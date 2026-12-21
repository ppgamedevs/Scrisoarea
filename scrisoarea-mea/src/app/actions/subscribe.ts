"use server"

import { SITE_URL } from "@/lib/seo/site"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import { monthlyLineItem } from "@/lib/monthly-subscription"
import { isMonthlyBani, MONTHLY_AMOUNT_HELP } from "@/lib/monthly-amounts"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { stopOwnedMonthlyDonation } from "@/lib/monthly-stop"
import type { MonthlyStopResult } from "@/lib/monthly-stop-flow"
import { getSession, requireDonor } from "@/lib/auth"
import {
    isProfileOwnerId,
    isStripeSubscriptionId,
    MONTHLY_OWNER_KEY,
} from "@/lib/monthly-management"

type StartResult = { success: true; url: string } | { success: false; error: string }

export async function startMonthlySubscription(bani: number): Promise<StartResult> {
    if (!isStripeConfigured()) {
        return { success: false, error: "Plățile cu cardul nu sunt disponibile momentan." }
    }
    if (!isMonthlyBani(bani)) {
        return { success: false, error: MONTHLY_AMOUNT_HELP }
    }
    const amount = String(bani / 100)

    try {
        const lineItem = await monthlyLineItem(bani)
        const user = await getSession()
        const ownerMetadata: Record<string, string> = {}
        if (user?.emailVerified && (user.role === "DONOR" || user.role === "SPONSOR") &&
            isProfileOwnerId(user.id)) {
            ownerMetadata[MONTHLY_OWNER_KEY] = user.id
        }
        const checkout = await getStripe().checkout.sessions.create({
            mode: "subscription",
            locale: "ro",
            billing_address_collection: "auto",
            phone_number_collection: { enabled: false },
            line_items: [lineItem],
            metadata: {
                kind: "monthly_support",
                amount,
            },
            subscription_data: {
                description: "Donație lunară pentru funcționarea Visuri pe hârtie",
                metadata: {
                    kind: "monthly_support",
                    amount,
                    ...ownerMetadata,
                },
            },
            custom_text: {
                submit: {
                    message: "Donație lunară pentru funcționarea asociației, separată de cadourile copiilor. Poți opri oricând.",
                },
            },
            success_url: `${SITE_URL}/donatie-lunara/confirmare?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${SITE_URL}/donatie-lunara?suma=${amount}`,
        })

        if (!checkout.url) {
            return { success: false, error: "Abonamentul nu a putut fi inițiat. Încearcă din nou." }
        }
        return { success: true, url: checkout.url }
    } catch (error) {
        console.error("[stripe] monthly subscription failed", error)
        return { success: false, error: "Abonamentul nu a putut fi inițiat. Încearcă din nou." }
    }
}

async function updateMonthlyDonation(formData: FormData, retryEmail: boolean) {
    const user = await requireDonor()
    const subscriptionId = formData.get("subscriptionId")
    let result: MonthlyStopResult = "eroare"
    if (typeof subscriptionId === "string" && isStripeSubscriptionId(subscriptionId)) {
        try {
            result = await stopOwnedMonthlyDonation(user, subscriptionId, retryEmail)
        } catch {
            console.error("[monthly-stop] could not verify subscription state")
        }
    }
    revalidatePath("/profil")
    redirect(`/profil?donatie=${result}#donatie-lunara`)
}

export async function stopMonthlyDonation(formData: FormData) {
    if (formData.get("confirm") !== "yes") redirect("/profil?donatie=eroare#donatie-lunara")
    return updateMonthlyDonation(formData, false)
}

export async function retryMonthlyCancellationEmail(formData: FormData) {
    return updateMonthlyDonation(formData, true)
}
