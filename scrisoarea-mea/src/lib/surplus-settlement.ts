import "server-only"
import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { getStripe } from "@/lib/stripe"
import { hasVerifiedPublicImpactProof } from "@/lib/impact-display"
import { GENERAL_FUND_NAME, GENERAL_FUND_SLUG, FundDirection } from "@/lib/fund"
import { planSurplus, SURPLUS_CONSENT_ACTION, SURPLUS_COST_ACTION, SURPLUS_POLICY_VERSION, SURPLUS_TRANSFER_TYPE } from "@/lib/surplus-policy"

const bani = (amount: unknown) => Math.round(Number(amount) * 100)
const liveWhere = { status: "SUCCEEDED", currency: "RON", stripeSessionId: { startsWith: "cs_live_" } } as const

function json(value: string | null) {
    try { return value ? JSON.parse(value) as Record<string, unknown> : null } catch { return null }
}

async function snapshot(db: Prisma.TransactionClient, letterId: string) {
    const letter = await db.scrisoare.findUnique({
        where: { id: letterId },
        include: {
            institution: { select: { disabledAt: true } },
            proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } },
            donations: { where: liveWhere, select: { id: true, amount: true, stripePaymentIntentId: true }, orderBy: { id: "asc" } },
        },
    })
    if (!letter || letter.institution.disabledAt || !hasVerifiedPublicImpactProof(letter)) return null
    const [consents, costRecords, priorIn] = await Promise.all([
        db.actionLog.findMany({ where: { actionType: SURPLUS_CONSENT_ACTION, targetId: { in: letter.donations.map(d => d.id) } }, select: { targetId: true, metadata: true } }),
        db.actionLog.findMany({ where: { actionType: SURPLUS_COST_ACTION, targetId: letterId }, orderBy: { createdAt: "asc" }, select: { metadata: true } }),
        db.fundTransaction.findMany({ where: { sourceLetterId: letterId, direction: "IN" }, select: { type: true, amount: true } }),
    ])
    const amounts = letter.donations.map(d => {
        const amountBani = bani(d.amount)
        const consented = consents.some(c => {
            const m = json(c.metadata)
            return c.targetId === d.id && m?.version === SURPLUS_POLICY_VERSION && m.letterId === letterId &&
                m.amountBani === amountBani && m.currency === "RON"
        })
        return { id: d.id, amountBani, stripePaymentIntentId: d.stripePaymentIntentId, consented }
    })
    const recorded = costRecords.length === 1 ? json(costRecords[0].metadata) : null
    if (costRecords.length > 1 || (costRecords.length === 1 && (!recorded || typeof recorded.actualCostBani !== "number" || !Number.isSafeInteger(recorded.actualCostBani) || recorded.actualCostBani < 0))) {
        throw new Error("Decontul existent necesită verificare manuală.")
    }
    const blockedOtherTransfer = priorIn.some(t => t.type !== SURPLUS_TRANSFER_TYPE)
    const transferredBani = priorIn.filter(t => t.type === SURPLUS_TRANSFER_TYPE).reduce((sum, t) => sum + bani(t.amount), 0)
    if (transferredBani > 0 && !recorded) throw new Error("Transferul anterior necesită reconciliere manuală.")
    return {
        letterId: letter.id, slug: letter.slug, childFirstName: letter.childFirstName,
        amounts, recordedCostBani: recorded ? recorded.actualCostBani as number : null,
        confirmedCashBani: amounts.reduce((sum, d) => sum + d.amountBani, 0),
        consentedCashBani: amounts.filter(d => d.consented).reduce((sum, d) => sum + d.amountBani, 0),
        transferredBani, blockedOtherTransfer,
    }
}

export async function getSurplusSettlementView(letterId: string) {
    const s = await snapshot(prisma, letterId)
    if (!s) return null
    return {
        confirmedCashBani: s.confirmedCashBani, consentedCashBani: s.consentedCashBani,
        transferredBani: s.transferredBani, recordedCostBani: s.recordedCostBani,
        blockedOtherTransfer: s.blockedOtherTransfer,
    }
}

/** Recheck each actual live payment before crediting spendable surplus. Never trust a test receipt. */
async function verifyLiveCash(amounts: NonNullable<Awaited<ReturnType<typeof snapshot>>>["amounts"]) {
    if (!amounts.length) return
    const stripe = getStripe()
    const seen = new Set<string>()
    for (const donation of amounts) {
        const id = donation.stripePaymentIntentId
        if (!id || seen.has(id)) throw new Error("Există plăți fără identificator unic. Verifică manual.")
        seen.add(id)
        const intent = await stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] })
        const charge = intent.latest_charge
        if (intent.id !== id || !intent.livemode || intent.currency !== "ron" || intent.status !== "succeeded" ||
            intent.amount_received !== donation.amountBani ||
            !charge || typeof charge === "string" || !charge.livemode || !charge.paid || !charge.captured ||
            charge.amount_captured !== donation.amountBani || charge.amount_refunded !== 0 || charge.refunded || charge.disputed) {
            throw new Error("O plată nu este confirmată integral sau necesită reconciliere Stripe. Nu s-a transferat nimic.")
        }
    }
}

export async function settleSurplus(input: { letterId: string; adminId: string; actualCostBani: number; receiptReference: string }) {
    if (!Number.isSafeInteger(input.actualCostBani) || input.actualCostBani < 0) throw new Error("Cost real invalid.")
    const receiptReference = input.receiptReference.trim().slice(0, 500)
    const before = await snapshot(prisma, input.letterId)
    if (!before) throw new Error("Este necesară o dovadă de livrare validă și aprobată.")
    if (before.blockedOtherTransfer) throw new Error("Există un alt transfer din această scrisoare. Este necesară reconcilierea manuală.")
    if (before.recordedCostBani !== null && before.recordedCostBani !== input.actualCostBani) throw new Error("Costul decontat nu poate fi modificat printr-un nou transfer.")
    if (before.recordedCostBani === null && receiptReference.length < 5) throw new Error("Completează referința bonului/facturii sau justificarea costului.")
    await verifyLiveCash(before.amounts)

    return prisma.$transaction(async tx => {
        const current = await snapshot(tx, input.letterId)
        if (!current || current.blockedOtherTransfer || JSON.stringify(current) !== JSON.stringify(before)) {
            throw new Error("Datele s-au schimbat. Verifică din nou decontul.")
        }
        const plan = planSurplus({
            confirmedCashBani: current.confirmedCashBani, consentedCashBani: current.consentedCashBani,
            actualGiftCostBani: input.actualCostBani, alreadyTransferredBani: current.transferredBani,
        })
        if (current.recordedCostBani === null) {
            await tx.actionLog.create({ data: {
                actorType: "ADMIN", actorId: input.adminId, actionType: SURPLUS_COST_ACTION,
                targetType: "SCRISOARE", targetId: input.letterId,
                metadata: JSON.stringify({ actualCostBani: input.actualCostBani, receiptReference, currency: "RON" }),
            } })
        }
        if (plan.transferableBani > 0) {
            const fund = await tx.fund.upsert({
                where: { slug: GENERAL_FUND_SLUG }, update: {},
                create: { slug: GENERAL_FUND_SLUG, name: GENERAL_FUND_NAME, description: "Surplusuri confirmate și donații redirecționate cu acord pentru alte nevoi verificate." },
            })
            // Cumulative idempotency key permits subsequent late confirmed payments with the same locked cost.
            const idempotencyKey = `verified_surplus:${input.letterId}:${current.transferredBani + plan.transferableBani}`
            await tx.fundTransaction.create({ data: {
                fundId: fund.id, type: SURPLUS_TRANSFER_TYPE, direction: FundDirection.IN,
                amount: plan.transferableBani / 100, sourceLetterId: input.letterId,
                note: "Cost real documentat; numai plăți live cu acord de surplus.", publicNote: "Surplus după livrarea verificată a unui cadou.",
                createdById: input.adminId, idempotencyKey,
            } })
            await tx.actionLog.create({ data: {
                actorType: "ADMIN", actorId: input.adminId, actionType: "LETTER_SURPLUS_TRANSFERRED_V1",
                targetType: "SCRISOARE", targetId: input.letterId,
                metadata: JSON.stringify({ actualCostBani: input.actualCostBani, confirmedCashBani: current.confirmedCashBani, consentedCashBani: current.consentedCashBani, transferredBani: plan.transferableBani, previousTransferredBani: current.transferredBani, consentedDonationIds: current.amounts.filter(d => d.consented).map(d => d.id), restrictedRemainderBani: plan.restrictedRemainderBani }),
            } })
        }
        return { transferred: plan.transferableBani / 100, restricted: plan.restrictedRemainderBani / 100, slug: current.slug }
    })
}
