import { createHash } from "node:crypto"

export const PROOF_NOTICE_EVENT = "DONOR_PROOF_NOTICE_ENABLED_V1"
export const PROOF_NOTICE_PENDING = "DONOR_PROOF_EMAIL_PENDING"
export const PROOF_NOTICE_SENT = "DONOR_PROOF_EMAIL_SENT"
export const PROOF_NOTICE_REVIEW = "DONOR_PROOF_EMAIL_REVIEW"
export const PROOF_NOTICE_CANCELED = "DONOR_PROOF_EMAIL_CANCELED"
export const proofNoticeEventId = (letterId: string) => "proof-notice-v1:" + letterId
export function normalizeProofEmail(value: string | null | undefined) {
    const email = (value || "").trim().toLowerCase()
    return /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email) && email.length <= 254 ? email : null
}
export function proofNoticeRecipientId(letterId: string, email: string) {
    return "proof-mail-v1:" + createHash("sha256").update(letterId + "\0" + email).digest("hex")
}
export function selectProofRecipientEmails(
    donations: { status: string; currency: string; stripeSessionId?: string | null; donorEmail?: string | null; amount: unknown }[],
    claims: { status: string; donorEmail?: string | null; receivedByNgoAt?: unknown; outboundDeliveredAt?: unknown }[],
) {
    const cash = donations.filter(d => d.status === "SUCCEEDED" && d.currency === "RON" &&
        d.stripeSessionId?.startsWith("cs_live_") && Number(d.amount) > 0).map(d => d.donorEmail)
    const gifts = claims.filter(c => !["CANCELED", "EXPIRED", "PENDING"].includes(c.status) &&
        (c.receivedByNgoAt || c.outboundDeliveredAt)).map(c => c.donorEmail)
    return [...new Set([...cash, ...gifts].map(normalizeProofEmail).filter((x): x is string => !!x))].sort()
}
export function proofNoticeRetrySafe(firstAttemptAt: string | undefined, now: number) {
    if (!firstAttemptAt) return true
    const t = Date.parse(firstAttemptAt)
    // Resend's idempotency window is 24h. Unknown older attempts require manual review.
    return Number.isFinite(t) && now >= t && now - t < 23 * 60 * 60 * 1000
}
