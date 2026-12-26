import test from "node:test"
import assert from "node:assert/strict"
import { selectProofRecipientEmails, proofNoticeRecipientId, normalizeProofEmail, proofNoticeRetrySafe } from "../src/lib/proof-notification-policy"

const paid = { status: "SUCCEEDED", currency: "RON", stripeSessionId: "cs_live_fixture", amount: 150 }
test("one individual email per real contributor; no test, unpaid or blank-email donors", () => {
    const emails = selectProofRecipientEmails([
        { ...paid, donorEmail: " DONOR@example.test " },
        { ...paid, donorEmail: "donor@example.test" },
        { ...paid, donorEmail: "other@example.test" },
        { ...paid, donorEmail: "" },
        { ...paid, donorEmail: "test@example.test", stripeSessionId: "cs_test_fixture" },
        { ...paid, donorEmail: "pending@example.test", status: "PENDING" },
        { ...paid, donorEmail: "refunded@example.test", status: "REFUNDED" },
    ], [
        { status: "SHIPPED", donorEmail: "gift@example.test", receivedByNgoAt: true },
        { status: "COMPLETED", donorEmail: "donor@example.test", outboundDeliveredAt: true },
        { status: "CANCELED", donorEmail: "canceled@example.test", receivedByNgoAt: true },
        { status: "PENDING", donorEmail: "reserved@example.test" },
    ])
    assert.deepEqual(emails, ["donor@example.test", "gift@example.test", "other@example.test"])
})
test("recipient id is deterministic per wish and email, not raw email", () => {
    const id = proofNoticeRecipientId("wish-a", "donor@example.test")
    assert.equal(id, proofNoticeRecipientId("wish-a", "donor@example.test"))
    assert.notEqual(id, proofNoticeRecipientId("wish-b", "donor@example.test"))
    assert.notEqual(id, proofNoticeRecipientId("wish-a", "other@example.test"))
    assert.ok(!id.includes("donor@example.test"))
    assert.equal(normalizeProofEmail("a@example.test, b@example.test"), null)
})
test("ambiguous sends cannot be retried after provider idempotency window", () => {
    const now = Date.parse("2026-12-26T12:00:00Z")
    assert.equal(proofNoticeRetrySafe(undefined, now), true)
    assert.equal(proofNoticeRetrySafe("2026-12-26T10:00:00Z", now), true)
    assert.equal(proofNoticeRetrySafe("2026-12-25T10:00:00Z", now), false)
    assert.equal(proofNoticeRetrySafe("invalid", now), false)
})
