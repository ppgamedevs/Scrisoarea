import test from "node:test"
import assert from "node:assert/strict"
import { acceptsMoneyDonation, planSurplus } from "../src/lib/surplus-policy"

test("cash donations remain open through funding and delivery until proof approval or closure", () => {
    const letter = { status: "ACTIV", moderationStatus: "approved", proofApproved: false, institution: { disabledAt: null } }
    for (const status of ["ACTIV", "FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT"]) assert.equal(acceptsMoneyDonation({ ...letter, status }), true)
    assert.equal(acceptsMoneyDonation({ ...letter, status: "FINANTAT", proofApproved: true }), false)
    assert.equal(acceptsMoneyDonation({ ...letter, status: "INCHIS" }), false)
    assert.equal(acceptsMoneyDonation({ ...letter, status: "EXTERN_FULFILLED" }), false)
    assert.equal(acceptsMoneyDonation({ ...letter, moderationStatus: "archived" }), false)
    assert.equal(acceptsMoneyDonation({ ...letter, institution: { disabledAt: "2026-12-25" } } ), false)
})
test("500 lei donated, 200 lei documented expense, 300 lei surplus with consent", () => {
    assert.deepEqual(planSurplus({ confirmedCashBani: 50000, consentedCashBani: 50000, actualGiftCostBani: 20000, alreadyTransferredBani: 0 }), { transferableBani: 30000, restrictedRemainderBani: 0 })
})
test("restricted legacy and expressly reallocated donations cannot become spendable surplus", () => {
    assert.deepEqual(planSurplus({ confirmedCashBani: 15500, consentedCashBani: 0, actualGiftCostBani: 15000, alreadyTransferredBani: 0 }), { transferableBani: 0, restrictedRemainderBani: 500 })
    assert.deepEqual(planSurplus({ confirmedCashBani: 25500, consentedCashBani: 10000, actualGiftCostBani: 15000, alreadyTransferredBani: 0 }), { transferableBani: 10000, restrictedRemainderBani: 500 })
})
test("repeat settlement credits only newly available surplus; no over-transfer", () => {
    assert.equal(planSurplus({ confirmedCashBani: 50000, consentedCashBani: 50000, actualGiftCostBani: 20000, alreadyTransferredBani: 30000 }).transferableBani, 0)
    assert.equal(planSurplus({ confirmedCashBani: 55000, consentedCashBani: 55000, actualGiftCostBani: 20000, alreadyTransferredBani: 30000 }).transferableBani, 5000)
    assert.throws(() => planSurplus({ confirmedCashBani: 100, consentedCashBani: 200, actualGiftCostBani: 0, alreadyTransferredBani: 0 }))
    assert.throws(() => planSurplus({ confirmedCashBani: 100, consentedCashBani: 100, actualGiftCostBani: 100, alreadyTransferredBani: 50 }))
})
