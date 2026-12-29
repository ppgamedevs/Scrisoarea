import test from "node:test"
import assert from "node:assert/strict"
import {
    DONATION_BLOCKED_STATUSES,
    financialSummary,
    fulfillmentMethodLabel,
    fundedContributorName,
    isFullyFundedByConfirmedAmount,
    isNgoQueueLetter,
    matchesNgoFilter,
    publicFulfillmentLabel,
} from "../src/lib/ngo-fulfillment"

const funded = {
    status: "FINANTAT",
    moderationStatus: "approved",
    collectedAmount: 150,
    targetAmount: 150,
    approvedTargetAmount: 150,
    proofApproved: false,
}

test("confirmed collected amount decides funding, pending reservations do not", () => {
    assert.equal(isFullyFundedByConfirmedAmount(funded), true)
    assert.equal(isFullyFundedByConfirmedAmount({ ...funded, collectedAmount: 149 }), false)
    assert.equal(isFullyFundedByConfirmedAmount({ ...funded, collectedAmount: 180 }), true)
})

test("existing fully funded approved letters enter the NGO queue", () => {
    assert.equal(isNgoQueueLetter(funded), true)
    assert.equal(isNgoQueueLetter({ ...funded, status: "ACTIV" }), true)
    assert.equal(isNgoQueueLetter({ ...funded, fulfillmentClaims: [{ status: "SHIPPED" }] }), false)
    assert.equal(isNgoQueueLetter({ ...funded, moderationStatus: "externally_fulfilled", status: "EXTERN_FULFILLED" }), false)
    assert.equal(isNgoQueueLetter({ ...funded, proofApproved: true, status: "ACTIV", moderationStatus: "approved" }), false)
    assert.equal(isNgoQueueLetter({ ...funded, proofApproved: true, status: "INCHIS", moderationStatus: "fulfilled" }), false)
})

test("queue filters follow operational stages", () => {
    assert.equal(matchesNgoFilter(funded, "purchase"), true)
    assert.equal(matchesNgoFilter({ ...funded, status: "IN_ACHIZITIE" }, "purchasing"), true)
    assert.equal(matchesNgoFilter({ ...funded, status: "EXPEDIATA" }, "shipped"), true)
    assert.equal(matchesNgoFilter({ ...funded, status: "LIVRAT" }, "delivered"), true)
    assert.equal(matchesNgoFilter({ ...funded, status: "INCHIS", ngoFulfillment: { awaitingProof: true } }, "awaiting_proof"), true)
})

test("public labels hide internal operations", () => {
    assert.equal(publicFulfillmentLabel(funded), "Finanțată — Obiectiv atins")
    assert.equal(publicFulfillmentLabel({ ...funded, status: "IN_ACHIZITIE" }), "În curs de achiziție")
    assert.equal(publicFulfillmentLabel({ ...funded, status: "EXPEDIATA" }), "Cadou expediat")
    assert.equal(publicFulfillmentLabel({ ...funded, status: "LIVRAT" }), "Cadou livrat")
    assert.equal(publicFulfillmentLabel({ ...funded, status: "INCHIS", proofApproved: true, moderationStatus: "fulfilled" }), "Dorință îndeplinită")
    assert.equal(publicFulfillmentLabel({ ...funded, status: "INCHIS", proofApproved: false }), "Cadou livrat")
})

test("operational funded statuses stay distinct from ordinary fundraising", () => {
    for (const status of ["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT", "INCHIS"]) {
        assert.equal((DONATION_BLOCKED_STATUSES as readonly string[]).includes(status), true)
    }
})

test("surplus uses recorded purchase cost when available", () => {
    assert.deepEqual(financialSummary({ target: 150, collected: 180, purchaseCost: 140, donorCount: 2 }), {
        needed: 150,
        collected: 180,
        actualCost: 140,
        surplus: 40,
        donorCount: 2,
    })
    assert.equal(financialSummary({ target: 150, collected: 150, donorCount: 1 }).surplus, 0)
})

test("funded letters show who paid, including anonymous donors and the fund", () => {
    assert.equal(fundedContributorName({ donorName: "Liviu Popescu", isAnonymous: false }), "Liviu P")
    assert.equal(fundedContributorName({ donorName: "Andreea Ionescu", isAnonymous: false }), "Andreea I")
    assert.equal(fundedContributorName({ donorName: "Maria Pop", isAnonymous: true }), "Anonim")
    assert.equal(fundedContributorName({ fromFund: true }), "Fondul pentru alte dorințe")
})

test("completed letters keep distinct fulfillment methods", () => {
    assert.equal(fulfillmentMethodLabel({ status: "INCHIS", moderationStatus: "fulfilled" }), "Donație prin platformă")
    assert.equal(fulfillmentMethodLabel({ fulfillmentClaims: [{ status: "COMPLETED" }] }), "Îndeplinită direct")
    assert.equal(fulfillmentMethodLabel({ status: "EXTERN_FULFILLED", moderationStatus: "externally_fulfilled" }), "Îndeplinită extern")
})
