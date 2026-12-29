import "server-only"
import type { Prisma } from "@prisma/client"
import { publicProofUrl } from "@/lib/impact-display"
import { enqueueProofNoticesInTx } from "@/lib/proof-notifications"

/** Finalize only after every uploaded file has been reviewed and at least one approved, usable proof exists. */
export async function publishReviewedProofInTx(tx: Prisma.TransactionClient, letterId: string) {
    const letter = await tx.scrisoare.findUnique({
        where: { id: letterId },
        select: {
            slug: true, proofApproved: true, moderationStatus: true, status: true,
            institution: { select: { disabledAt: true } },
            proofs: { select: { moderationStatus: true, url: true } },
        },
    })
    if (!letter || letter.institution.disabledAt ||
        ["archived", "rejected", "pending_review", "draft"].includes(letter.moderationStatus) ||
        letter.proofs.some(p => p.moderationStatus === "PENDING") ||
        !letter.proofs.some(p => p.moderationStatus === "APPROVED" && publicProofUrl(p.url))) return null
    if (letter.proofApproved && letter.status === "INCHIS" && letter.moderationStatus === "fulfilled") {
        return { slug: letter.slug, newlyPublished: false }
    }
    await tx.scrisoare.update({
        where: { id: letterId },
        data: { proofApproved: true, status: "INCHIS", moderationStatus: "fulfilled" },
    })
    await tx.letterNgoFulfillment.updateMany({
        where: { scrisoareId: letterId },
        data: { awaitingProof: false, closedAt: new Date() },
    })
    // Only the transition from unpublished to approved activates new email notifications.
    if (!letter.proofApproved) await enqueueProofNoticesInTx(tx, letterId, true)
    return { slug: letter.slug, newlyPublished: !letter.proofApproved }
}
