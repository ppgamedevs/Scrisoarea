import assert from "node:assert/strict"
import test from "node:test"
import type { Prisma } from "@prisma/client"
import { markExternallyFulfilledInTx, recordLateExternalPaymentInTx } from "../src/lib/fund"
import { planSurplus } from "../src/lib/surplus-policy"

function fixture(collectedAmount: number, patch: Record<string, unknown> = {}) {
    const letter = { id: "wish", status: "ACTIV", moderationStatus: "approved", proofApproved: false, externallyFulfilledAt: null, targetAmount: 150, collectedAmount, institution: { disabledAt: null }, ...patch }
    const logs: Array<{ actionType: string; targetId: string; metadata: string }> = []
    const tx = {
        scrisoare: {
            findUnique: async () => ({ ...letter }),
            update: async ({ data }: { data: object }) => Object.assign(letter, data),
        },
        actionLog: {
            findFirst: async ({ where }: { where: { actionType: string; targetId: string } }) =>
                logs.find(l => l.actionType === where.actionType && l.targetId === where.targetId) || null,
            create: async ({ data }: { data: typeof logs[number] }) => { logs.push(data); return data },
        },
        // A funding mutation here fails the test, even if a donated balance exists.
        fundTransaction: { create: async () => { throw Error("Must not credit fund automatically") } },
        fund: { upsert: async () => { throw Error("Must not open fund from external status action") } },
    } as unknown as Prisma.TransactionClient
    return { tx, letter, logs }
}

test("external fulfillment of partially funded gift reserves all money pending verified settlement", async () => {
    const { tx, letter, logs } = fixture(100)
    const result = await markExternallyFulfilledInTx(tx, { letterId: "wish", adminId: "admin" })
    assert.equal(result.transferred, 0)
    assert.equal(letter.collectedAmount, 100)
    assert.equal(letter.status, "EXTERN_FULFILLED")
    assert.equal(JSON.parse(logs[0].metadata).requiresVerifiedDeliverySettlement, true)
    const repeated = await markExternallyFulfilledInTx(tx, { letterId: "wish", adminId: "admin" })
    assert.equal(repeated.alreadyDone, true)
    assert.equal(logs.length, 1)
})

test("fully funded case needs explicit admin confirmation and no automatic transfer", async () => {
    const { tx, letter } = fixture(175)
    await assert.rejects(markExternallyFulfilledInTx(tx, { letterId: "wish", adminId: "admin" }), /FULLY_FUNDED_WARNING/)
    assert.equal(letter.status, "ACTIV")
    const result = await markExternallyFulfilledInTx(tx, { letterId: "wish", adminId: "admin", confirmFullyFunded: true })
    assert.equal(result.transferred, 0)
})

test("already verified or hidden wishes cannot be incorrectly marked external", async () => {
    for (const patch of [{ proofApproved: true }, { moderationStatus: "archived" }, { institution: { disabledAt: new Date() } }]) {
        const { tx } = fixture(0, patch)
        await assert.rejects(markExternallyFulfilledInTx(tx, { letterId: "wish", adminId: "admin" }), /Doar o dorință/)
    }
})

test("late cash and matching remain reserved with distinct idempotent audit entries", async () => {
    const { tx, logs } = fixture(0)
    for (let i=0; i<2; i++) {
        await recordLateExternalPaymentInTx(tx, { letterId: "wish", donationId: "donation", amount: 50, kind: "cash" })
        await recordLateExternalPaymentInTx(tx, { letterId: "wish", donationId: "donation", amount: 50, kind: "matching" })
    }
    assert.equal(logs.length, 2)
    assert.deepEqual(logs.map(x => JSON.parse(x.metadata).transferred), [0,0])
    assert.deepEqual(logs.map(x => x.actionType), ["LATE_EXTERNAL_CASH_HELD","LATE_EXTERNAL_MATCH_HELD"])
})

test("zero documented gift expense permits only consented verified cash, not legacy or matching; retries transfer zero", () => {
    const input = { confirmedCashBani: 15000, consentedCashBani: 5000, actualGiftCostBani: 0, alreadyTransferredBani: 0 }
    const first = planSurplus(input)
    assert.equal(first.transferableBani, 5000)
    assert.equal(first.restrictedRemainderBani, 10000)
    assert.equal(planSurplus({ ...input, alreadyTransferredBani: 5000 }).transferableBani, 0)
})
