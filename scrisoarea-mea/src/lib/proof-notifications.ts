import "server-only"
import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { publicImpactWhere } from "@/lib/impact"
import { publicProofUrl } from "@/lib/impact-display"
import { sendProofDeliveryEmail } from "@/lib/email"
import {
    PROOF_NOTICE_EVENT, PROOF_NOTICE_PENDING, PROOF_NOTICE_SENT, PROOF_NOTICE_REVIEW, PROOF_NOTICE_CANCELED,
    proofNoticeEventId, proofNoticeRecipientId, selectProofRecipientEmails, proofNoticeRetrySafe,
} from "@/lib/proof-notification-policy"

const enabled = () => process.env.VERCEL_ENV === "production"
const actor = { actorType: "SYSTEM", actorId: "proof-notifications", targetType: "SCRISOARE" }

async function eligibleRecipients(db: Prisma.TransactionClient, letterId: string) {
    const letter = await db.scrisoare.findFirst({
        where: { ...publicImpactWhere, id: letterId },
        select: {
            proofs: { select: { moderationStatus: true, url: true } },
            donations: { where: { status: "SUCCEEDED" }, select: { status: true, currency: true, stripeSessionId: true, donorEmail: true, amount: true } },
            fulfillmentClaims: { select: { status: true, donorEmail: true, receivedByNgoAt: true, outboundDeliveredAt: true } },
        },
    })
    if (!letter || letter.proofs.some(p => p.moderationStatus === "PENDING") ||
        !letter.proofs.some(p => p.moderationStatus === "APPROVED" && publicProofUrl(p.url))) return null
    return selectProofRecipientEmails(letter.donations, letter.fulfillmentClaims)
}

/** Called inside the same transaction that publishes a new verified proof, or settles a late payment.
 *  Existing historical proofs do not activate notices. Preview must never queue/send live mail.
 */
export async function enqueueProofNoticesInTx(tx: Prisma.TransactionClient, letterId: string, activate = false) {
    if (!enabled()) return
    const eventId = proofNoticeEventId(letterId)
    if (!activate && !(await tx.actionLog.findUnique({ where: { id: eventId }, select: { id: true } }))) return
    const recipients = await eligibleRecipients(tx, letterId)
    if (recipients === null) return
    if (activate) await tx.actionLog.upsert({
        where: { id: eventId }, update: {},
        create: { id: eventId, ...actor, actionType: PROOF_NOTICE_EVENT, targetId: letterId },
    })
    for (const email of recipients) {
        const id = proofNoticeRecipientId(letterId, email)
        await tx.actionLog.upsert({
            where: { id }, update: {},
            create: { id, ...actor, actionType: PROOF_NOTICE_PENDING, targetId: letterId },
        })
    }
}

function attemptData(raw: string | null): { firstAttemptAt?: string } {
    try {
        if (!raw) return {}
        const value = JSON.parse(raw)
        return typeof value.firstAttemptAt === "string" ? { firstAttemptAt: value.firstAttemptAt } : {}
    } catch { return {} }
}

/** Persistent queue; same provider idempotency key on retry, no recipient list exposed in email.
 *  On an unresolved send after the provider's idempotency window, fail closed for manual review.
 */
export async function processProofNotices(letterId?: string) {
    if (!enabled()) return { sent: 0, review: 0, pending: 0 }
    const rows = await prisma.actionLog.findMany({
        where: { actionType: PROOF_NOTICE_PENDING, ...(letterId ? { targetId: letterId } : {}) },
        orderBy: { createdAt: "asc" }, take: 50,
        select: { id: true, targetId: true, metadata: true },
    })
    const summary = { sent: 0, review: 0, pending: 0 }
    for (const row of rows) {
        try {
            const recipients = await eligibleRecipients(prisma, row.targetId)
            if (recipients === null) { summary.pending++; continue }
            const email = recipients.find(e => proofNoticeRecipientId(row.targetId, e) === row.id)
            if (!email) {
                await prisma.actionLog.updateMany({ where: { id: row.id, actionType: PROOF_NOTICE_PENDING }, data: { actionType: PROOF_NOTICE_CANCELED } })
                continue
            }
            const old = attemptData(row.metadata)
            if ((row.metadata && !old.firstAttemptAt) || !proofNoticeRetrySafe(old.firstAttemptAt, Date.now())) {
                const marked = await prisma.actionLog.updateMany({ where: { id: row.id, actionType: PROOF_NOTICE_PENDING, metadata: row.metadata }, data: { actionType: PROOF_NOTICE_REVIEW } })
                summary.review += marked.count
                continue
            }
            const attempt = old.firstAttemptAt || new Date().toISOString()
            const metadata = JSON.stringify({ firstAttemptAt: attempt })
            if (!old.firstAttemptAt) {
                const claim = await prisma.actionLog.updateMany({ where: { id: row.id, actionType: PROOF_NOTICE_PENDING, metadata: row.metadata }, data: { metadata } })
                if (claim.count !== 1) continue
            }
            const accepted = await sendProofDeliveryEmail({ to: email, letterId: row.targetId, idempotencyKey: row.id })
            if (!accepted?.id) throw new Error("Proof email acceptance unknown")
            const saved = await prisma.actionLog.updateMany({
                where: { id: row.id, actionType: PROOF_NOTICE_PENDING },
                data: { actionType: PROOF_NOTICE_SENT, metadata: JSON.stringify({ firstAttemptAt: attempt, providerId: accepted.id, sentAt: new Date().toISOString() }) },
            })
            summary.sent += saved.count
        } catch {
            // No full email addresses or private message bodies in runtime logs.
            console.error("[proof-email] queued notice not confirmed", row.id)
            summary.pending++
        }
    }
    return summary
}
