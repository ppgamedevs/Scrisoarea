import type Stripe from "stripe"
import prisma from "@/lib/prisma"
import { getStripe } from "@/lib/stripe"
import { isMonthlyBani, parseMonthlyAmountBani, type MonthlyAmount } from "@/lib/monthly-amounts"
import { monthlyCheckoutLine } from "@/lib/monthly-checkout-line"

export { MONTHLY_AMOUNTS, isMonthlyAmount } from "@/lib/monthly-amounts"
export type { MonthlyAmount } from "@/lib/monthly-amounts"

function priceLookupKey(amount: MonthlyAmount) {
    return `visuri_monthly_${amount}`
}

export async function ensureMonthlyPrice(amount: MonthlyAmount) {
    const stripe = getStripe()
    const lookupKey = priceLookupKey(amount)
    const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 })
    const found = existing.data[0]
    if (found) return found.id

    const created = await stripe.prices.create({
        currency: "ron",
        unit_amount: amount * 100,
        recurring: { interval: "month" },
        lookup_key: lookupKey,
        transfer_lookup_key: true,
        nickname: `${amount} lei / lună`,
        product_data: {
            name: "Donație lunară — Visuri pe hârtie",
        },
    })
    return created.id
}

export async function monthlyLineItem(bani: number) {
    return monthlyCheckoutLine(
        bani,
        ensureMonthlyPrice,
        async (priceId) => {
            const price = await getStripe().prices.retrieve(priceId)
            if (price.currency !== "ron" || price.recurring?.interval !== "month" || price.recurring.interval_count !== 1) {
                throw new Error("Invalid monthly support price")
            }
            return typeof price.product === "string" ? price.product : price.product.id
        },
    )
}

function subscriptionIdOf(session: Stripe.Checkout.Session) {
    if (typeof session.subscription === "string") return session.subscription
    return session.subscription?.id ?? null
}

function customerIdOf(session: Stripe.Checkout.Session) {
    if (typeof session.customer === "string") return session.customer
    return session.customer?.id ?? null
}

function mapSubscriptionStatus(status: string | null | undefined, paid: boolean) {
    if (status === "active" || status === "trialing" || (paid && !status)) return "ACTIVE"
    if (status === "past_due" || status === "unpaid") return "PAST_DUE"
    if (status === "canceled") return "CANCELED"
    if (paid) return "ACTIVE"
    return "INCOMPLETE"
}

export async function syncMonthlyCheckout(
    session: Stripe.Checkout.Session,
    loadSubscription = (id: string) => getStripe().subscriptions.retrieve(id),
) {
    if (session.mode !== "subscription" || session.metadata?.kind !== "monthly_support") return null
    if (session.currency && session.currency !== "ron") return null

    const stripeSubscriptionId = subscriptionIdOf(session)
    if (!stripeSubscriptionId) return null
    let subscriptionStatus: string | null = null
    let bani = parseMonthlyAmountBani(session.metadata?.amount ?? "")
    if (stripeSubscriptionId) {
        const subscription = await loadSubscription(stripeSubscriptionId)
        subscriptionStatus = subscription.status
        const price = subscription.items.data[0]?.price
        if (price?.currency && price.currency !== "ron") return null
        if (typeof price?.unit_amount === "number") bani = price.unit_amount
    }
    bani ??= session.amount_total
    if (!isMonthlyBani(bani)) return null

    const paid = session.payment_status === "paid" || session.status === "complete"
    const stripeCustomerId = customerIdOf(session)
    const donorEmail = session.customer_details?.email || session.customer_email || ""
    const data = {
        stripeSessionId: session.id,
        amount: bani / 100,
        currency: "RON",
        status: mapSubscriptionStatus(subscriptionStatus, paid),
    }

    return prisma.monthlySubscription.upsert({
        where: { stripeSubscriptionId },
        create: { ...data, stripeSubscriptionId, stripeCustomerId, donorEmail },
        update: {
            ...data,
            ...(stripeCustomerId ? { stripeCustomerId } : {}),
            ...(donorEmail ? { donorEmail } : {}),
        },
    })
}

export async function syncMonthlySubscriptionRecord(subscription: Stripe.Subscription) {
    if (subscription.metadata?.kind !== "monthly_support") return null
    const price = subscription.items.data[0]?.price
    if (price?.currency && price.currency !== "ron") return null
    const bani = price?.unit_amount ?? parseMonthlyAmountBani(subscription.metadata.amount ?? "")
    const status = mapSubscriptionStatus(subscription.status, subscription.status === "active")
    const stripeSubscriptionId = subscription.id
    if (!isMonthlyBani(bani)) {
        await prisma.monthlySubscription.updateMany({ where: { stripeSubscriptionId }, data: { status } })
        return prisma.monthlySubscription.findUnique({ where: { stripeSubscriptionId } })
    }
    return prisma.monthlySubscription.upsert({
        where: { stripeSubscriptionId },
        create: {
            stripeSubscriptionId,
            stripeCustomerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
            amount: bani / 100,
            currency: "RON",
            status,
        },
        // Only Checkout owns these contact fields; a subscription replay must never erase them.
        update: { status },
    })
}
