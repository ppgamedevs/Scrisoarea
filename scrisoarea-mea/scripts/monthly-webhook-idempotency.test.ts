import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import type Stripe from "stripe"
import { createClient } from "@libsql/client"

test("monthly webhook upserts share a canonical identity across orders and replays", async () => {
    const directory = await mkdtemp(join(tmpdir(), "vph-monthly-webhook-"))
    const url = "file:" + join(directory, "fixture.db")
    process.env.TURSO_DATABASE_URL = url
    delete process.env.TURSO_AUTH_TOKEN
    const fixture = createClient({ url })
    try {
        await fixture.executeMultiple(`
            CREATE TABLE MonthlySubscription (
                id TEXT NOT NULL PRIMARY KEY, stripeCustomerId TEXT, stripeSubscriptionId TEXT UNIQUE,
                stripeSessionId TEXT UNIQUE, amount DECIMAL NOT NULL, currency TEXT NOT NULL DEFAULT 'RON',
                donorEmail TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'INCOMPLETE',
                createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL
            );
        `)
        const { prisma } = await import("../src/lib/prisma")
        try {
            const { syncMonthlyCheckout, syncMonthlySubscriptionRecord } = await import("../src/lib/monthly-subscription")
            for (const order of ["checkout-first", "subscription-first", "concurrent"] as const) {
                const subscriptionId = "sub_fixture_" + order
                const sessionId = "cs_fixture_" + order
                const subscription = {
                    id: subscriptionId, customer: "cus_fixture", status: "active",
                    metadata: { kind: "monthly_support", amount: "12.79" },
                    items: { data: [{ price: { currency: "ron", unit_amount: 1279 } }] },
                } as unknown as Stripe.Subscription
                const checkout = {
                    id: sessionId, customer: "cus_fixture", mode: "subscription", currency: "ron",
                    subscription: subscriptionId, payment_status: "paid", status: "complete",
                    amount_total: 1279, metadata: { kind: "monthly_support", amount: "12.79" },
                    customer_details: { email: "fixture@example.test" },
                } as Stripe.Checkout.Session
                async function loadSubscription(id: string) {
                    assert.equal(id, subscriptionId)
                    return subscription
                }
                if (order === "checkout-first") {
                    await syncMonthlyCheckout(checkout, loadSubscription)
                    await syncMonthlySubscriptionRecord(subscription)
                } else if (order === "subscription-first") {
                    await syncMonthlySubscriptionRecord(subscription)
                    await syncMonthlyCheckout(checkout, loadSubscription)
                } else {
                    await Promise.all([syncMonthlySubscriptionRecord(subscription), syncMonthlyCheckout(checkout, loadSubscription)])
                }
                await syncMonthlyCheckout(checkout, loadSubscription)
                await syncMonthlyCheckout({ ...checkout, customer_details: null, customer: null }, loadSubscription)
                await syncMonthlySubscriptionRecord({ ...subscription, status: "canceled" })

                const rows = await prisma.monthlySubscription.findMany({ where: { stripeSubscriptionId: subscriptionId } })
                assert.equal(rows.length, 1, order)
                assert.equal(rows[0].stripeSessionId, sessionId, order)
                assert.equal(rows[0].stripeCustomerId, "cus_fixture", order)
                assert.equal(rows[0].donorEmail, "fixture@example.test", order)
                assert.equal(String(rows[0].amount), "12.79", order)
                assert.equal(rows[0].status, "CANCELED", order)
                assert.equal(await syncMonthlyCheckout({ ...checkout, subscription: null }, loadSubscription), null)
            }
            assert.equal(await prisma.monthlySubscription.count(), 3)
        } finally {
            await prisma.$disconnect()
        }
    } finally {
        fixture.close()
        await rm(directory, { recursive: true, force: true })
    }
})
