import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { isExternallyFulfilled, publicTargetAmount } from "@/lib/letter-moderation"
import { SURPLUS_TRANSFER_TYPE } from "@/lib/surplus-policy"

export const GENERAL_FUND_SLUG = "fondul-pentru-alte-dorinte"
export const GENERAL_FUND_NAME = "Fondul pentru alte dorințe"

export const FundTxType = {
    EXTERNAL_FULFILLMENT_TRANSFER: "external_fulfillment_transfer",
    FUND_ALLOCATION_TO_LETTER: "fund_allocation_to_letter",
    LATE_DONATION_TRANSFER: "late_donation_transfer",
    VERIFIED_DELIVERY_SURPLUS: SURPLUS_TRANSFER_TYPE,
} as const

export type FundTxTypeValue = (typeof FundTxType)[keyof typeof FundTxType]

export const FundDirection = {
    IN: "IN",
    OUT: "OUT",
} as const

export const FUND_TX_LABELS: Record<string, string> = {
    external_fulfillment_transfer: "Transfer din dorință îndeplinită extern",
    fund_allocation_to_letter: "Alocat unei alte dorințe",
    late_donation_transfer: "Donație finalizată după îndeplinirea externă",
    [SURPLUS_TRANSFER_TYPE]: "Surplus după livrare verificată",
}

export async function ensureGeneralFund() {
    return prisma.fund.upsert({
        where: { slug: GENERAL_FUND_SLUG },
        update: {},
        create: {
            slug: GENERAL_FUND_SLUG,
            name: GENERAL_FUND_NAME,
            description:
                "Banii redirecționați din dorințe îndeplinite extern, folosiți exclusiv pentru alte nevoi verificate.",
        },
    })
}

export async function getFundBalances(fundId?: string) {
    const fund = fundId
        ? await prisma.fund.findUnique({ where: { id: fundId } })
        : await ensureGeneralFund()
    if (!fund) throw new Error("Fond inexistent.")

    const [inAgg, outAgg, helped] = await Promise.all([
        prisma.fundTransaction.aggregate({
            where: { fundId: fund.id, direction: FundDirection.IN },
            _sum: { amount: true },
            _count: true,
        }),
        prisma.fundTransaction.aggregate({
            where: { fundId: fund.id, direction: FundDirection.OUT },
            _sum: { amount: true },
            _count: true,
        }),
        prisma.fundTransaction.findMany({
            where: {
                fundId: fund.id,
                type: FundTxType.FUND_ALLOCATION_TO_LETTER,
                destinationLetterId: { not: null },
            },
            select: { destinationLetterId: true },
            distinct: ["destinationLetterId"],
        }),
    ])

    const totalIn = Number(inAgg._sum.amount || 0)
    const totalOut = Number(outAgg._sum.amount || 0)
    const available = Math.round((totalIn - totalOut) * 100) / 100

    return {
        fund,
        available: Math.max(0, available),
        totalIn,
        totalOut,
        lettersHelped: helped.length,
        inCount: inAgg._count,
        outCount: outAgg._count,
    }
}

export async function getFundAllocatedToLetter(letterId: string) {
    const agg = await prisma.fundTransaction.aggregate({
        where: {
            destinationLetterId: letterId,
            type: FundTxType.FUND_ALLOCATION_TO_LETTER,
            direction: FundDirection.OUT,
        },
        _sum: { amount: true },
    })
    return Number(agg._sum.amount || 0)
}

export async function getSurplusTransferredFromLetter(letterId: string) {
    const agg = await prisma.fundTransaction.aggregate({
        where: { sourceLetterId: letterId, type: SURPLUS_TRANSFER_TYPE, direction: FundDirection.IN },
        _sum: { amount: true },
    })
    return Number(agg._sum.amount || 0)
}

export async function getSettledDonatedAmount(letterId: string) {
    const letter = await prisma.scrisoare.findUnique({
        where: { id: letterId },
        select: { collectedAmount: true },
    })
    return Number(letter?.collectedAmount || 0)
}

type TxClient = Prisma.TransactionClient

/** Mark an externally provided gift; funds remain restricted until the same proof-and-cost
 *  settlement used for other wishes validates each cash payment and its explicit consent.
 *  Historic external transfers are never repaired from a gross collected balance.
 */
export async function markExternallyFulfilledInTx(
    tx: TxClient,
    input: {
        letterId: string
        adminId: string
        note?: string | null
        confirmFullyFunded?: boolean
    }
) {
    const letter = await tx.scrisoare.findUnique({
        where: { id: input.letterId },
        include: { institution: { select: { disabledAt: true } } },
    })
    if (!letter) throw new Error("Scrisoare inexistentă.")
    if (isExternallyFulfilled(letter)) return { letter, transferred: 0, alreadyDone: true as const }
    if (letter.institution.disabledAt || letter.moderationStatus !== "approved" || letter.proofApproved ||
        !["ACTIV", "FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT"].includes(letter.status)) {
        throw new Error("Doar o dorință aprobată, fără dovadă finală, poate fi marcată ca îndeplinită extern.")
    }

    const target = publicTargetAmount(letter)
    const collected = Number(letter.collectedAmount)
    if (collected >= target && collected > 0 && !input.confirmFullyFunded) {
        throw new Error("FULLY_FUNDED_WARNING: Dorința este deja complet finanțată. Confirmă explicit dacă vrei totuși îndeplinire externă.")
    }

    await tx.scrisoare.update({
        where: { id: letter.id },
        data: {
            moderationStatus: "externally_fulfilled",
            status: "EXTERN_FULFILLED",
            externallyFulfilledAt: new Date(),
            externallyFulfilledById: input.adminId,
            externalFulfillmentNote: input.note?.trim() || null,
        },
    })

    await tx.actionLog.create({
        data: {
            actorType: "ADMIN",
            actorId: input.adminId,
            actionType: "LETTER_EXTERNALLY_FULFILLED",
            targetType: "SCRISOARE",
            targetId: letter.id,
            metadata: JSON.stringify({
                transferred: 0, collected, target, note: input.note?.trim() || null,
                requiresVerifiedDeliverySettlement: true,
            }),
        },
    })
    return { letter, transferred: 0, alreadyDone: false as const }
}

export async function allocateFundToLetterInTx(
    tx: TxClient,
    input: {
        letterId: string
        amount: number
        adminId: string
        note?: string | null
    }
) {
    const amount = Math.round(Number(input.amount) * 100) / 100
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Sumă invalidă.")
    }

    const fund = await tx.fund.upsert({
        where: { slug: GENERAL_FUND_SLUG },
        update: {},
        create: {
            slug: GENERAL_FUND_SLUG,
            name: GENERAL_FUND_NAME,
            description:
                "Banii redirecționați din dorințe îndeplinite extern, folosiți exclusiv pentru alte nevoi verificate.",
        },
    })

    const [inAgg, outAgg] = await Promise.all([
        tx.fundTransaction.aggregate({
            where: { fundId: fund.id, direction: FundDirection.IN },
            _sum: { amount: true },
        }),
        tx.fundTransaction.aggregate({
            where: { fundId: fund.id, direction: FundDirection.OUT },
            _sum: { amount: true },
        }),
    ])
    const available =
        Math.round((Number(inAgg._sum.amount || 0) - Number(outAgg._sum.amount || 0)) * 100) / 100
    if (amount > available) {
        throw new Error(`Sold insuficient. Disponibil: ${formatRon(available)}.`)
    }

    const letter = await tx.scrisoare.findUnique({
        where: { id: input.letterId }, include: { institution: { select: { disabledAt: true } } },
    })
    if (!letter) throw new Error("Scrisoare inexistentă.")
    if (letter.institution.disabledAt) throw new Error("Instituția este dezactivată.")

    const blockedStatuses = [
        "EXTERN_FULFILLED",
        "INCHIS",
        "LIVRAT",
        "EXPEDIATA",
        "IN_ACHIZITIE",
        "ANULAT",
        "RESPINS",
        "FINALIZAT",
    ]
    const blockedModeration = [
        "externally_fulfilled",
        "archived",
        "rejected",
        "draft",
        "pending_review",
    ]
    if (blockedStatuses.includes(letter.status) || blockedModeration.includes(letter.moderationStatus)) {
        throw new Error("Această dorință nu poate primi alocări din fond.")
    }
    if (letter.moderationStatus !== "approved") {
        throw new Error("Doar dorințele aprobate pot primi alocări din fond.")
    }

    const target = publicTargetAmount(letter)
    const collected = Number(letter.collectedAmount)
    const remaining = Math.max(0, target - collected)
    if (remaining <= 0) {
        throw new Error("Dorința este deja complet finanțată.")
    }
    if (amount > remaining) {
        throw new Error(`Suma depășește necesarul rămas (${formatRon(remaining)}).`)
    }

    const wishLabel = `Dorința lui ${letter.childFirstName}`
    const nextCollected = collected + amount

    await tx.fundTransaction.create({
        data: {
            fundId: fund.id,
            type: FundTxType.FUND_ALLOCATION_TO_LETTER,
            direction: FundDirection.OUT,
            amount,
            destinationLetterId: letter.id,
            note: input.note?.trim() || null,
            publicNote: `${formatRon(amount)} alocați către dorința «${wishLabel}»`,
            createdById: input.adminId,
            idempotencyKey: `allocation:${letter.id}:${Date.now()}:${amount}`,
        },
    })

    await tx.scrisoare.update({
        where: { id: letter.id },
        data: {
            collectedAmount: { increment: amount },
            ...(nextCollected >= target && letter.status === "ACTIV"
                ? { status: "FINANTAT", fundedAt: letter.fundedAt ?? new Date() }
                : {}),
        },
    })

    await tx.actionLog.create({
        data: {
            actorType: "ADMIN",
            actorId: input.adminId,
            actionType: "FUND_ALLOCATED_TO_LETTER",
            targetType: "SCRISOARE",
            targetId: letter.id,
            metadata: JSON.stringify({ amount, note: input.note?.trim() || null }),
        },
    })

    return { amount, remainingAfter: Math.max(0, remaining - amount) }
}

/** Keep late funds attached to the original wish; record the need for review.
 *  The verified delivery settlement checks Stripe, cost, and consent before crediting the fund.
 *  Matching is not donor cash and is never automatically transferred.
 */
export async function recordLateExternalPaymentInTx(
    tx: TxClient,
    input: { letterId: string; donationId: string; amount: number; kind: "cash" | "matching" }
) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) return
    const actionType = input.kind === "cash" ? "LATE_EXTERNAL_CASH_HELD" : "LATE_EXTERNAL_MATCH_HELD"
    const existing = await tx.actionLog.findFirst({ where: { actionType, targetId: input.donationId } })
    if (existing) return
    await tx.actionLog.create({
        data: {
            actorType: "SYSTEM", actorId: "stripe",
            actionType,
            targetType: "Donation",
            targetId: input.donationId,
            metadata: JSON.stringify({ letterId: input.letterId, amountBani: Math.round(input.amount * 100), currency: "RON", transferred: 0, requiresVerifiedDeliverySettlement: true }),
        },
    })
}

export async function getLegacyExternalTransferredFromLetter(letterId: string) {
    const agg = await prisma.fundTransaction.aggregate({
        where: {
            sourceLetterId: letterId,
            type: { in: [FundTxType.EXTERNAL_FULFILLMENT_TRANSFER, FundTxType.LATE_DONATION_TRANSFER] },
            direction: FundDirection.IN,
        },
        _sum: { amount: true },
    })
    return Number(agg._sum.amount || 0)
}

function formatRon(amount: number) {
    return new Intl.NumberFormat("ro-RO", {
        style: "currency",
        currency: "RON",
        maximumFractionDigits: 0,
    }).format(amount)
}
