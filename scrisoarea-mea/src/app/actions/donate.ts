"use server"

import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { canDonate } from "@/lib/permissions"
import { amountExceedsMaxMessage, MAX_APPROVED_TARGET_RON } from "@/lib/letter-moderation"
import { acceptsMoneyDonation, SURPLUS_CONSENT_ACTION, SURPLUS_POLICY_VERSION, SURPLUS_POLICY_TEXT } from "@/lib/surplus-policy"
import { SITE_URL } from "@/lib/seo/site"
import { getStripe, isStripeConfigured } from "@/lib/stripe"
import { failPendingDonation } from "@/lib/donations"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type StartResult = { success: true; url: string } | { success: false; error: string }

function fail(error: string): StartResult {
    return { success: false, error }
}

function cleanName(value: string) {
    return value.trim().replace(/\s+/g, " ").slice(0, 60)
}

export async function startStripeDonation(formData: FormData): Promise<StartResult> {
    if (!isStripeConfigured()) {
        return fail("Plățile cu cardul nu sunt disponibile momentan.")
    }

    const rawAmount = Number(formData.get("amount"))
    const scrisoareId = String(formData.get("scrisoareId") || "")
    const isAnonymous = formData.get("isAnonymous") === "1"
    const email = String(formData.get("email") || "").trim().toLowerCase()
    const firstName = cleanName(String(formData.get("firstName") || ""))
    const lastName = cleanName(String(formData.get("lastName") || ""))

    if (!scrisoareId) return fail("Scrisoare lipsă.")
    if (formData.get("surplusConsent") !== SURPLUS_POLICY_VERSION) return fail("Confirmă acordul pentru utilizarea surplusului înainte de plată.")
    if (!Number.isFinite(rawAmount)) return fail("Suma invalidă.")
    const amount = Math.round(rawAmount * 100) / 100
    if (amount < 5) return fail("Minim 5 RON.")
    if (amount > MAX_APPROVED_TARGET_RON) return fail(amountExceedsMaxMessage())

    if (!isAnonymous) {
        if (firstName.length < 2 || lastName.length < 2) {
            return fail("Completează prenumele și numele pentru chitanță, sau donează anonim.")
        }
        if (!EMAIL_RE.test(email)) return fail("Email invalid.")
    } else if (email && !EMAIL_RE.test(email)) {
        return fail("Email invalid.")
    }

    const session = await getSession()
    const letter = await prisma.scrisoare.findUnique({
        where: { id: scrisoareId },
        include: {
            institution: { select: { disabledAt: true } },
        },
    })
    if (!letter) return fail("Scrisoare inexistentă.")
    if (!acceptsMoneyDonation(letter)) {
        return fail("Această scrisoare nu acceptă donații.")
    }
    if (!canDonate(session, letter)) {
        return fail("Nu poți dona pentru această scrisoare.")
    }
    // The target is an estimate, not a payment cap. Every new payment requires versioned surplus consent.

    const donation = await prisma.$transaction(async tx => {
        const currentLetter = await tx.scrisoare.findFirst({
            where: { id: scrisoareId, institution: { disabledAt: null } },
            select: { moderationStatus: true, status: true, proofApproved: true, externallyFulfilledAt: true },
        })
        if (!currentLetter || !acceptsMoneyDonation(currentLetter)) return null
        const created = await tx.donation.create({
            data: {
                amount,
                currency: "RON",
                donorEmail: email,
                donorName: isAnonymous ? "Anonim" : `${firstName} ${lastName}`,
                isAnonymous,
                status: "PENDING",
                scrisoareId,
                payerUserId: session?.id,
                payerRole: session?.role,
            },
        })
        await tx.actionLog.create({ data: {
            actorType: "DONOR", actorId: session?.id || created.id,
            actionType: SURPLUS_CONSENT_ACTION, targetType: "Donation", targetId: created.id,
            metadata: JSON.stringify({ version: SURPLUS_POLICY_VERSION, text: SURPLUS_POLICY_TEXT, letterId: scrisoareId, amountBani: Math.round(amount * 100), currency: "RON" }),
        } })
        return created
    }).catch(() => null)
    if (!donation) return fail("Donația nu poate fi inițiată pentru această scrisoare.")

    try {
        const stripe = getStripe()
        const checkout = await stripe.checkout.sessions.create(
            {
                mode: "payment",
                locale: "ro",
                submit_type: "donate",
                integration_identifier: "visuri_hosted_donations",
                client_reference_id: donation.id,
                billing_address_collection: "auto",
                phone_number_collection: { enabled: false },
                customer_creation: "if_required",
                ...(email ? { customer_email: email } : {}),
                expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
                line_items: [
                    {
                        quantity: 1,
                        price_data: {
                            currency: "ron",
                            unit_amount: Math.round(amount * 100),
                            product_data: {
                                name: `Donație pentru ${letter.childFirstName}`,
                                description: "Scrisoare verificată · Visuri pe hârtie",
                            },
                        },
                    },
                ],
                metadata: {
                    donationId: donation.id,
                    scrisoareId,
                    anonymous: isAnonymous ? "1" : "0",
                    surplusPolicy: SURPLUS_POLICY_VERSION,
                },
                payment_intent_data: {
                    description: `Donație Visuri pe hârtie pentru ${letter.childFirstName}`,
                    metadata: {
                        donationId: donation.id,
                        anonymous: isAnonymous ? "1" : "0",
                        surplusPolicy: SURPLUS_POLICY_VERSION,
                    },
                },
                custom_text: {
                    submit: {
                        message: isAnonymous
                            ? "Donație anonimă. Numele nu este publicat. Cadoul are prioritate; surplusul neutilizat ajută alte dorințe verificate, conform acordului tău."
                            : "Cadoul copilului are prioritate. Surplusul neutilizat ajută alte dorințe verificate, conform acordului tău.",
                    },
                },
                success_url: `${SITE_URL}/donatie/confirmare?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${SITE_URL}/donatie/cancel?donationId=${donation.id}`,
            },
            { idempotencyKey: `donation-${donation.id}` }
        )

        if (!checkout.url) {
            await failPendingDonation(donation.id)
            return fail("Plata nu a putut fi inițiată. Încearcă din nou.")
        }

        await prisma.donation.update({
            where: { id: donation.id },
            data: { stripeSessionId: checkout.id },
        })

        return { success: true, url: checkout.url }
    } catch (error) {
        console.error("[stripe] checkout create failed", error)
        await failPendingDonation(donation.id)
        return fail("Plata nu a putut fi inițiată. Încearcă din nou.")
    }
}
