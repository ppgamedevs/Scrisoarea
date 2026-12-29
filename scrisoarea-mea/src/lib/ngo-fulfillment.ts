import { publicTargetAmount } from "@/lib/letter-moderation"

export const NGO_QUEUE_STATUSES = ["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT"] as const
export const FUNDED_OR_LATER_STATUSES = [
    "FINANTAT",
    "IN_ACHIZITIE",
    "EXPEDIATA",
    "LIVRAT",
    "INCHIS",
    "FINALIZAT",
    "EXTERN_FULFILLED",
] as const

export const NGO_FILTERS = [
    { id: "all", label: "Toate" },
    { id: "purchase", label: "De achiziționat" },
    { id: "purchasing", label: "În achiziție" },
    { id: "shipped", label: "Expediate" },
    { id: "delivered", label: "Livrate" },
    { id: "awaiting_proof", label: "În așteptarea dovezii" },
] as const

export type NgoFilterId = (typeof NGO_FILTERS)[number]["id"]

export const DELIVERY_METHODS = [
    { value: "COURIER", label: "Curier" },
    { value: "HAND", label: "Predare personală" },
    { value: "OTHER", label: "Altă metodă" },
] as const

export type FulfillmentLetter = {
    status: string
    moderationStatus: string
    collectedAmount: unknown
    approvedTargetAmount?: unknown
    targetAmount: unknown
    proofApproved?: boolean | null
    externallyFulfilledAt?: Date | string | null
    fundedAt?: Date | string | null
    ngoFulfillment?: { awaitingProof?: boolean | null } | null
}

export function confirmedCollectedAmount(letter: { collectedAmount: unknown }) {
    return Math.max(0, Number(letter.collectedAmount) || 0)
}

export function isFullyFundedByConfirmedAmount(letter: FulfillmentLetter) {
    const target = publicTargetAmount(letter)
    return target > 0 && confirmedCollectedAmount(letter) >= target
}

export function isDirectOrExternalFulfillment(letter: {
    status?: string | null
    moderationStatus?: string | null
    externallyFulfilledAt?: Date | string | null
    fulfillmentClaims?: { status?: string | null }[] | null
}) {
    if (
        letter.moderationStatus === "externally_fulfilled" ||
        letter.status === "EXTERN_FULFILLED" ||
        letter.externallyFulfilledAt
    ) {
        return true
    }
    return Boolean(
        letter.fulfillmentClaims?.some((claim) => claim.status === "SHIPPED" || claim.status === "COMPLETED")
    )
}

export function isNgoFulfillmentEligible(letter: FulfillmentLetter & {
    fulfillmentClaims?: { status?: string | null }[] | null
}) {
    if (letter.moderationStatus !== "approved" && letter.moderationStatus !== "fulfilled") return false
    if (isDirectOrExternalFulfillment(letter)) return false
    if (!isFullyFundedByConfirmedAmount(letter) && !(FUNDED_OR_LATER_STATUSES as readonly string[]).includes(letter.status)) {
        return false
    }
    if (letter.status === "ACTIV" && !isFullyFundedByConfirmedAmount(letter)) return false
    return (
        isFullyFundedByConfirmedAmount(letter) ||
        (NGO_QUEUE_STATUSES as readonly string[]).includes(letter.status) ||
        letter.status === "INCHIS"
    )
}

export function isNgoQueueLetter(letter: FulfillmentLetter & {
    fulfillmentClaims?: { status?: string | null }[] | null
}) {
    if (!isNgoFulfillmentEligible(letter)) return false
    if (letter.proofApproved && letter.moderationStatus === "fulfilled") return false
    if (letter.status === "INCHIS" && letter.proofApproved) return false
    return true
}

export function ngoStageLabel(letter: FulfillmentLetter) {
    const stage = ngoQueueStage(letter)
    if (stage === "purchasing") return "În achiziție"
    if (stage === "shipped") return "Expediată"
    if (stage === "delivered") return "Livrată"
    if (stage === "awaiting_proof") return "În așteptarea dovezii"
    return "De achiziționat"
}

export function adminStatusTone(status: string, awaitingProof?: boolean | null) {
    if (awaitingProof || status === "INCHIS") return "bg-violet-50 text-violet-800"
    if (status === "LIVRAT") return "bg-teal-50 text-teal-800"
    if (status === "EXPEDIATA") return "bg-sky-50 text-sky-800"
    if (status === "IN_ACHIZITIE") return "bg-amber-50 text-amber-800"
    return "bg-emerald-50 text-emerald-800"
}

export function ngoQueueStage(letter: FulfillmentLetter): NgoFilterId | "closed" {
    if (letter.ngoFulfillment?.awaitingProof || (letter.status === "INCHIS" && !letter.proofApproved)) {
        return "awaiting_proof"
    }
    if (letter.status === "LIVRAT") return "delivered"
    if (letter.status === "EXPEDIATA") return "shipped"
    if (letter.status === "IN_ACHIZITIE") return "purchasing"
    return "purchase"
}

export function matchesNgoFilter(letter: FulfillmentLetter, filter: string) {
    if (!filter || filter === "all") return true
    return ngoQueueStage(letter) === filter
}

export function publicFulfillmentLabel(letter: {
    status?: string | null
    moderationStatus?: string | null
    proofApproved?: boolean | null
}) {
    if (letter.proofApproved || letter.moderationStatus === "fulfilled" || letter.status === "INCHIS") {
        return letter.proofApproved || letter.moderationStatus === "fulfilled"
            ? "Dorință îndeplinită"
            : "Cadou livrat"
    }
    if (letter.status === "LIVRAT") return "Cadou livrat"
    if (letter.status === "EXPEDIATA") return "Cadou expediat"
    if (letter.status === "IN_ACHIZITIE") return "În curs de achiziție"
    if (letter.status === "FINANTAT") return "Finanțată — Obiectiv atins"
    return null
}

export function fulfillmentMethodLabel(letter: {
    status?: string | null
    moderationStatus?: string | null
    externallyFulfilledAt?: Date | string | null
    fulfillmentClaims?: { status?: string | null }[] | null
}) {
    if (isDirectOrExternalFulfillment(letter) && (letter.moderationStatus === "externally_fulfilled" || letter.status === "EXTERN_FULFILLED" || letter.externallyFulfilledAt)) {
        return "Îndeplinită extern"
    }
    if (letter.fulfillmentClaims?.some((claim) => claim.status === "SHIPPED" || claim.status === "COMPLETED")) {
        return "Îndeplinită direct"
    }
    return "Donație prin platformă"
}

export function daysSince(date?: Date | string | null, now = new Date()) {
    if (!date) return null
    const value = new Date(date)
    if (Number.isNaN(value.getTime())) return null
    return Math.max(0, Math.floor((now.getTime() - value.getTime()) / 86_400_000))
}

export function truncateDonorDisplayName(name?: string | null) {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "Donator"
    if (parts.length === 1) return parts[0]
    const lastInitial = parts[parts.length - 1].charAt(0).toLocaleUpperCase("ro-RO")
    return `${parts[0]} ${lastInitial}`
}

export function fundedContributorName(input: {
    donorName?: string | null
    isAnonymous?: boolean | null
    fromFund?: boolean
}) {
    if (input.fromFund) return "Fondul pentru alte dorințe"
    if (input.isAnonymous) return "Anonim"
    return truncateDonorDisplayName(input.donorName)
}

export function financialSummary(input: {
    target: number
    collected: number
    purchaseCost?: number | null
    donorCount: number
}) {
    const actualCost = input.purchaseCost != null && Number.isFinite(input.purchaseCost) ? input.purchaseCost : null
    const surplusBase = actualCost != null ? actualCost : input.target
    return {
        needed: input.target,
        collected: input.collected,
        actualCost,
        surplus: Math.round((input.collected - surplusBase) * 100) / 100,
        donorCount: input.donorCount,
    }
}

export function canDonateToLetterStatus(status: string) {
    return status === "ACTIV" || status === "NOU"
}

export const DONATION_BLOCKED_STATUSES = [
    "FINANTAT",
    "IN_ACHIZITIE",
    "EXPEDIATA",
    "LIVRAT",
    "INCHIS",
    "FINALIZAT",
    "EXTERN_FULFILLED",
] as const
