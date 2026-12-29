import prisma from "@/lib/prisma"
import { sendEmail } from "@/lib/email"
import { absoluteUrl } from "@/lib/seo/site"

export async function notifyDonorsGiftDispatched(letterId: string) {
    const letter = await prisma.scrisoare.findUnique({
        where: { id: letterId },
        select: {
            id: true,
            slug: true,
            childFirstName: true,
            donations: {
                where: { status: "SUCCEEDED" },
                select: { donorEmail: true, donorName: true },
            },
            ngoFulfillment: { select: { shipmentNotifiedAt: true } },
        },
    })
    if (!letter) return { sent: 0, skipped: 0 }

    const recipients = new Map<string, string>()
    for (const donation of letter.donations) {
        const email = donation.donorEmail.trim().toLowerCase()
        if (!email.includes("@") || recipients.has(email)) continue
        recipients.set(email, donation.donorName || "")
    }

    let sent = 0
    let skipped = 0
    for (const [email, donorName] of recipients) {
        const already = await prisma.actionLog.findFirst({
            where: {
                actionType: "NGO_GIFT_DISPATCH_EMAIL",
                targetType: "SCRISOARE",
                targetId: letter.id,
                metadata: { contains: email },
            },
            select: { id: true },
        })
        if (already) {
            skipped += 1
            continue
        }
        try {
            await sendEmail({
                to: email,
                template: "GIFT_DISPATCHED",
                data: {
                    donorName,
                    childName: letter.childFirstName,
                    letterUrl: letter.slug ? absoluteUrl(`/scrisori/${letter.slug}`) : "",
                },
                idempotencyKey: `gift-dispatched:${letter.id}:${email}`,
            })
            await prisma.actionLog.create({
                data: {
                    actorType: "SYSTEM",
                    actorId: "ngo-fulfillment",
                    actionType: "NGO_GIFT_DISPATCH_EMAIL",
                    targetType: "SCRISOARE",
                    targetId: letter.id,
                    metadata: JSON.stringify({ email }),
                },
            })
            sent += 1
        } catch (error) {
            console.error("[ngo-fulfillment] dispatch email failed", error)
        }
    }

    if (!letter.ngoFulfillment?.shipmentNotifiedAt) {
        await prisma.letterNgoFulfillment.updateMany({
            where: { scrisoareId: letter.id, shipmentNotifiedAt: null },
            data: { shipmentNotifiedAt: new Date() },
        })
    }

    return { sent, skipped }
}
