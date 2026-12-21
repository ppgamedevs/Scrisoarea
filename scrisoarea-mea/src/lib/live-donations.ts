import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"

// Count the original gross payment, not a match, transfer, subscription schedule or payout.
// A payment intent is the canonical identity when available; the session covers legacy rows.
const recordedLiveOneTime = Prisma.sql`
    WITH recorded AS (
        SELECT id, scrisoareId, paidAt, createdAt, CAST(ROUND(amount * 100) AS INTEGER) AS bani,
               ROW_NUMBER() OVER (
                   PARTITION BY COALESCE(NULLIF(stripePaymentIntentId, ''), stripeSessionId)
                   ORDER BY paidAt IS NULL, rowid
               ) AS payment_rank
        FROM Donation
        WHERE status = 'SUCCEEDED'
          AND stripeSessionId GLOB 'cs_live_?*'
          AND upper(currency) = 'RON'
          AND amount >= 0.01
    )
`

export async function getLiveRaised() {
    const [row] = await prisma.$queryRaw<Array<{
        gifts: number | bigint
        giftCount: number | bigint
        unassigned: number | bigint
        unassignedCount: number | bigint
    }>>`
        ${recordedLiveOneTime}
        SELECT COALESCE(SUM(CASE WHEN scrisoareId IS NOT NULL THEN bani END), 0) AS gifts,
               COUNT(scrisoareId) AS giftCount,
               COALESCE(SUM(CASE WHEN scrisoareId IS NULL THEN bani END), 0) AS unassigned,
               COUNT(*) - COUNT(scrisoareId) AS unassignedCount
        FROM recorded
        WHERE payment_rank = 1
    `
    return {
        gifts: { grossRon: Number(row?.gifts ?? 0) / 100, count: Number(row?.giftCount ?? 0) },
        unassigned: { grossRon: Number(row?.unassigned ?? 0) / 100, count: Number(row?.unassignedCount ?? 0) },
        // MonthlySubscription is lifecycle state, not paid invoices. Do not publish a fake zero or estimate.
        monthlyOperations: { grossRon: null, count: null, status: "awaiting_reconciliation" as const },
    }
}

const recordedDateSql = Prisma.sql`
    CASE WHEN typeof(COALESCE(r.paidAt, r.createdAt)) IN ('integer', 'real')
         THEN julianday(COALESCE(r.paidAt, r.createdAt) / 1000.0, 'unixepoch')
         ELSE julianday(COALESCE(r.paidAt, r.createdAt)) END
`

const recordedDateTextSql = Prisma.sql`strftime('%Y-%m-%dT%H:%M:%fZ', ${recordedDateSql})`

function parseRecordedDate(recordedAt: string | null) {
    return recordedAt ? new Date(recordedAt) : null
}

export async function listPublicTransactions(limit = 10) {
    // No names, emails, IDs, provider references, or child details leave the journal query.
    const capped = Number.isSafeInteger(limit) ? Math.min(100, Math.max(1, limit)) : 10
    const rows = await prisma.$queryRaw<Array<{
        recordedAt: string | null
        bani: number | bigint
        kind: "gift" | "unassigned"
    }>>`
        ${recordedLiveOneTime}
        SELECT ${recordedDateTextSql} AS recordedAt, bani,
               CASE WHEN scrisoareId IS NULL THEN 'unassigned' ELSE 'gift' END AS kind
        FROM recorded r
        WHERE payment_rank = 1
        ORDER BY ${recordedDateSql} DESC, r.id DESC
        LIMIT ${capped}
    `
    return rows.map(({ recordedAt, bani, kind }) => ({
        recordedAt: parseRecordedDate(recordedAt),
        amount: Number(bani) / 100,
        kind,
    }))
}


// Called only after requireAdmin in the private ledger.
export async function listAdminOneTimeTransactions() {
    const rows = await prisma.$queryRaw<Array<{
        id: string
        recordedAt: string | null
        bani: number | bigint
        letterId: string | null
        letterName: string | null
        letterCode: string | null
    }>>`
        ${recordedLiveOneTime}
        SELECT r.id, ${recordedDateTextSql} AS recordedAt, r.bani,
               s.id AS letterId, s.childFirstName AS letterName, s.publicCode AS letterCode
        FROM recorded r
        LEFT JOIN Scrisoare s ON s.id = r.scrisoareId
        WHERE r.payment_rank = 1
        ORDER BY ${recordedDateSql} DESC, r.id DESC
        LIMIT 100
    `
    return rows.map(({ bani, recordedAt, ...row }) => ({
        ...row,
        amount: Number(bani) / 100,
        recordedAt: parseRecordedDate(recordedAt),
    }))
}
