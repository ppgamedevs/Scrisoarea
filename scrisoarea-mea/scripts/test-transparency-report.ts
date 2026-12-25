import assert from "node:assert/strict"
import { test } from "node:test"
import { formatReportedDonationAmount } from "../src/lib/utils"

test("reporting counts confirmed gross gift payments, never estimates or internal transfers", async () => {
    process.env.TURSO_DATABASE_URL = "file::memory:"
    delete process.env.TURSO_AUTH_TOKEN
    const { default: db } = await import("../src/lib/prisma")
    const { getLiveRaised, listPublicTransactions, listAdminOneTimeTransactions } = await import("../src/lib/live-donations")
    try {
        await db.$executeRaw`CREATE TABLE Donation (
            id TEXT PRIMARY KEY, createdAt, paidAt, amount DECIMAL, status TEXT, stripeSessionId TEXT,
            stripePaymentIntentId TEXT, currency TEXT, scrisoareId TEXT, donorName TEXT, matchedAmount DECIMAL
        )`
        await db.$executeRaw`CREATE TABLE Scrisoare (id TEXT, childFirstName TEXT, publicCode TEXT)`
        await db.$executeRaw`INSERT INTO Scrisoare VALUES ('letter-1', 'PRIVATE-CHILD', 'PRIVATE-CODE')`
        await db.$executeRaw`CREATE TABLE MonthlySubscription (id TEXT, status TEXT, amount DECIMAL)`
        await db.$executeRaw`INSERT INTO MonthlySubscription VALUES ('monthly', 'ACTIVE', 10), ('failed', 'PAST_DUE', 10)`
        await db.$executeRaw`CREATE TABLE FundTransaction (id TEXT, amount DECIMAL)`
        await db.$executeRaw`INSERT INTO FundTransaction VALUES ('internal-transfer', 25.75)`
        const monthly = { grossRon: null, count: null, status: "awaiting_reconciliation" }
        assert.deepEqual(await getLiveRaised(), {
            gifts: { grossRon: 0, count: 0 }, unassigned: { grossRon: 0, count: 0 }, monthlyOperations: monthly,
        })
        assert.deepEqual(await listPublicTransactions(), [])

        const rows = [
            ["gift-1", "SUCCEEDED", "cs_live_gift", "pi_gift", "RON", "letter-1", 25.75, "2026-12-01T10:00:00.000Z"],
            ["duplicate", "SUCCEEDED", "cs_live_gift_retry", "pi_gift", "RON", "letter-1", 25.75, "2026-12-01T10:00:00.000Z"],
            ["unassigned", "SUCCEEDED", "cs_live_unassigned", null, "ron", null, 2.25, Date.parse("2026-12-02T10:00:00.000Z")],
            ["bad-prefix", "SUCCEEDED", "csXlive_ignored", null, "RON", "letter-1", 99, null],
            ["bad-prefix-empty", "SUCCEEDED", "cs_live_", null, "RON", "letter-1", 99, null],
            ["pending", "PENDING", "cs_live_pending", null, "RON", "letter-1", 99, null],
            ["failed", "FAILED", "cs_live_failed", null, "RON", "letter-1", 99, null],
            ["refunded", "REFUNDED", "cs_live_refunded", null, "RON", "letter-1", 99, null],
            ["test", "SUCCEEDED", "cs_test_ignore", null, "RON", "letter-1", 99, null],
            ["euros", "SUCCEEDED", "cs_live_euro", null, "EUR", "letter-1", 99, null],
            ["zero", "SUCCEEDED", "cs_live_zero", null, "RON", "letter-1", 0, null],
        ] as const
        for (const [id, status, session, intent, currency, letter, amount, paid] of rows) {
            await db.$executeRaw`INSERT INTO Donation VALUES (
                ${id}, '2026-12-04T10:00:00.000Z', ${paid}, ${amount}, ${status},
                ${session}, ${intent}, ${currency}, ${letter}, 'PRIVATE-DONOR', 700
            )`
        }
        const totals = await getLiveRaised()
        assert.deepEqual(totals, {
            gifts: { grossRon: 25.75, count: 1 }, unassigned: { grossRon: 2.25, count: 1 }, monthlyOperations: monthly,
        })
        assert.match(formatReportedDonationAmount(totals.gifts.grossRon), /25,75\s+RON/)
        const entries = await listPublicTransactions()
        assert.deepEqual(entries, [
            { recordedAt: new Date("2026-12-02T10:00:00.000Z"), amount: 2.25, kind: "unassigned" },
            { recordedAt: new Date("2026-12-01T10:00:00.000Z"), amount: 25.75, kind: "gift" },
        ])
        assert.deepEqual(await listPublicTransactions(1), entries.slice(0, 1))
        assert.deepEqual((await listAdminOneTimeTransactions()).map(x => [x.id, x.letterCode]), [
            ["unassigned", null], ["gift-1", "PRIVATE-CODE"],
        ])
    } finally {
        await db.$disconnect()
    }
})
