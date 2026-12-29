"use server"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { saveFile } from "@/lib/storage"
import { publicTargetAmount } from "@/lib/letter-moderation"
import { isVideoProof, MAX_PROOF_IMAGES, MAX_PROOF_VIDEOS, proofMediaType } from "@/lib/proof-media"
import {
    DELIVERY_METHODS,
    isDirectOrExternalFulfillment,
    isFullyFundedByConfirmedAmount,
} from "@/lib/ngo-fulfillment"
import { notifyDonorsGiftDispatched } from "@/lib/ngo-fulfillment-notify"
import { approveProof } from "@/app/actions/proof-actions"

const IMAGE_LIMIT = 4.5 * 1024 * 1024

function storedProofUrl(value: string) {
    if (value.startsWith("/uploads/")) return true
    try {
        const url = new URL(value)
        return url.protocol === "https:" || url.protocol === "http:"
    } catch {
        return false
    }
}

type ActionResult = { ok: true } | { ok: false; error: string }

async function requireAdmin() {
    try {
        const session = await getSession()
        if (session?.role !== "ADMIN") return null
        return session
    } catch {
        return null
    }
}

function revalidateLetter(id: string, slug?: string | null) {
    revalidatePath("/")
    revalidatePath("/admin/scrisori")
    revalidatePath(`/admin/scrisori/${id}`)
    revalidatePath("/admin/proofs")
    revalidatePath("/scrisori")
    revalidatePath(`/scrisori/${slug || id}`)
    revalidatePath("/profil")
    revalidatePath("/impact")
    revalidatePath(`/impact/${id}`)
    revalidatePath("/fapte")
    revalidatePath("/api/public/letters")
    revalidatePath("/api/public/impact")
}

type EligibleLetter = NonNullable<Awaited<ReturnType<typeof prisma.scrisoare.findUnique>>> & {
    fulfillmentClaims: { status: string }[]
    ngoFulfillment: Awaited<ReturnType<typeof prisma.letterNgoFulfillment.findUnique>>
    proofs: { id: string; moderationStatus: string }[]
}

async function loadEligibleLetter(id: string): Promise<{ error: string } | { letter: EligibleLetter }> {
    const letter = await prisma.scrisoare.findUnique({
        where: { id },
        include: {
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: true,
            proofs: { select: { id: true, moderationStatus: true } },
        },
    })
    if (!letter) return { error: "Scrisoare inexistentă." }
    if (letter.moderationStatus !== "approved" && letter.moderationStatus !== "fulfilled") {
        return { error: "Scrisoarea nu este eligibilă pentru îndeplinirea prin platformă." }
    }
    if (isDirectOrExternalFulfillment(letter)) {
        return { error: "Această scrisoare urmează un alt flux de îndeplinire." }
    }
    if (!isFullyFundedByConfirmedAmount(letter) && !["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT", "INCHIS"].includes(letter.status)) {
        return { error: "Scrisoarea nu a atins încă obiectivul din sume confirmate." }
    }
    return { letter }
}

async function ensureFunded(letter: {
    id: string
    status: string
    fundedAt: Date | null
    collectedAmount: unknown
    approvedTargetAmount: unknown
    targetAmount: unknown
    moderationStatus: string
}) {
    if (letter.status === "ACTIV" && isFullyFundedByConfirmedAmount(letter)) {
        await prisma.scrisoare.update({
            where: { id: letter.id },
            data: { status: "FINANTAT", fundedAt: letter.fundedAt ?? new Date() },
        })
        return "FINANTAT"
    }
    if (!letter.fundedAt && ["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT", "INCHIS"].includes(letter.status)) {
        await prisma.scrisoare.update({
            where: { id: letter.id },
            data: { fundedAt: new Date() },
        })
    }
    return letter.status === "ACTIV" ? "FINANTAT" : letter.status
}

async function logTransition(adminId: string, letterId: string, actionType: string, previous: string, next: string, extra?: Record<string, unknown>) {
    await prisma.actionLog.create({
        data: {
            actorType: "ADMIN",
            actorId: adminId,
            actionType,
            targetType: "SCRISOARE",
            targetId: letterId,
            metadata: JSON.stringify({ previous, next, ...extra }),
        },
    })
}

export async function startNgoPurchase(letterId: string): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    const status = await ensureFunded(loaded.letter)
    if (status === "IN_ACHIZITIE") return { ok: true }
    if (status !== "FINANTAT") return { ok: false, error: "Achiziția poate începe doar după finanțare." }

    await prisma.$transaction(async (tx) => {
        await tx.scrisoare.update({ where: { id: letterId }, data: { status: "IN_ACHIZITIE" } })
        await tx.letterNgoFulfillment.upsert({
            where: { scrisoareId: letterId },
            create: { scrisoareId: letterId },
            update: {},
        })
        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: admin.id,
                actionType: "NGO_PURCHASE_STARTED",
                targetType: "SCRISOARE",
                targetId: letterId,
                metadata: JSON.stringify({ previous: status, next: "IN_ACHIZITIE" }),
            },
        })
    })
    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function saveNgoPurchase(letterId: string, formData: FormData): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    const status = await ensureFunded(loaded.letter)
    if (!["FINANTAT", "IN_ACHIZITIE"].includes(status)) {
        return { ok: false, error: "Costul achiziției se poate înregistra înainte de expediere." }
    }

    const costRaw = String(formData.get("purchaseCost") || "").trim()
    const purchaseCost = costRaw ? Number(costRaw) : null
    if (purchaseCost != null && (!Number.isFinite(purchaseCost) || purchaseCost < 0)) {
        return { ok: false, error: "Costul real al achiziției este invalid." }
    }
    const dateRaw = String(formData.get("purchaseDate") || "").trim()
    const purchaseDate = dateRaw ? new Date(`${dateRaw}T12:00:00`) : null
    if (purchaseDate && Number.isNaN(purchaseDate.getTime())) {
        return { ok: false, error: "Data achiziției este invalidă." }
    }
    const purchaseNotes = String(formData.get("purchaseNotes") || "").trim() || null
    const invoice = formData.get("invoiceFile")
    let invoiceUrl = loaded.letter.ngoFulfillment?.invoiceUrl || null
    if (invoice instanceof File && invoice.size > 0) {
        if (invoice.size > IMAGE_LIMIT) return { ok: false, error: "Factura este prea mare. Încearcă un fișier sub 4.5MB." }
        invoiceUrl = await saveFile(invoice)
    }

    await prisma.$transaction(async (tx) => {
        if (status === "FINANTAT") {
            await tx.scrisoare.update({ where: { id: letterId }, data: { status: "IN_ACHIZITIE" } })
        }
        await tx.letterNgoFulfillment.upsert({
            where: { scrisoareId: letterId },
            create: {
                scrisoareId: letterId,
                purchaseCost,
                purchaseDate,
                purchaseNotes,
                invoiceUrl,
            },
            update: {
                purchaseCost,
                purchaseDate,
                purchaseNotes,
                invoiceUrl,
            },
        })
        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: admin.id,
                actionType: "NGO_PURCHASE_RECORDED",
                targetType: "SCRISOARE",
                targetId: letterId,
                metadata: JSON.stringify({ previous: status, next: status === "FINANTAT" ? "IN_ACHIZITIE" : status, purchaseCost }),
            },
        })
    })
    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function confirmNgoShipment(letterId: string, formData: FormData): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    const status = await ensureFunded(loaded.letter)
    if (status === "EXPEDIATA") {
        await notifyDonorsGiftDispatched(letterId)
        return { ok: true }
    }
    if (!["FINANTAT", "IN_ACHIZITIE"].includes(status)) {
        return { ok: false, error: "Expedierea se confirmă după finanțare." }
    }
    if (formData.get("confirmShipment") !== "on") {
        return { ok: false, error: "Confirmă că produsele au fost achiziționate și expediate." }
    }

    const shippedRaw = String(formData.get("shippedAt") || "").trim()
    const shippedAt = shippedRaw ? new Date(`${shippedRaw}T12:00:00`) : new Date()
    if (Number.isNaN(shippedAt.getTime())) return { ok: false, error: "Data expedierii este invalidă." }
    const deliveryMethod = String(formData.get("deliveryMethod") || "").trim()
    if (!DELIVERY_METHODS.some((method) => method.value === deliveryMethod)) {
        return { ok: false, error: "Alege metoda de livrare." }
    }
    const courierName = String(formData.get("courierName") || "").trim() || null
    const awbNumber = String(formData.get("awbNumber") || "").trim() || null
    const shipmentNotes = String(formData.get("shipmentNotes") || "").trim() || null

    await prisma.$transaction(async (tx) => {
        await tx.scrisoare.update({ where: { id: letterId }, data: { status: "EXPEDIATA" } })
        await tx.letterNgoFulfillment.upsert({
            where: { scrisoareId: letterId },
            create: {
                scrisoareId: letterId,
                shippedAt,
                deliveryMethod,
                courierName,
                awbNumber,
                shipmentNotes,
                shippedById: admin.id,
            },
            update: {
                shippedAt,
                deliveryMethod,
                courierName,
                awbNumber,
                shipmentNotes,
                shippedById: admin.id,
            },
        })
        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: admin.id,
                actionType: "NGO_SHIPMENT_CONFIRMED",
                targetType: "SCRISOARE",
                targetId: letterId,
                metadata: JSON.stringify({ previous: status, next: "EXPEDIATA", deliveryMethod }),
            },
        })
    })

    await notifyDonorsGiftDispatched(letterId)
    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function confirmNgoDelivery(letterId: string, formData: FormData): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    if (loaded.letter.status === "LIVRAT") return { ok: true }
    if (loaded.letter.status !== "EXPEDIATA") {
        return { ok: false, error: "Livrarea se confirmă după expediere." }
    }

    const deliveredRaw = String(formData.get("deliveredAt") || "").trim()
    const deliveredAt = deliveredRaw ? new Date(`${deliveredRaw}T12:00:00`) : new Date()
    if (Number.isNaN(deliveredAt.getTime())) return { ok: false, error: "Data livrării este invalidă." }
    const deliveryNotes = String(formData.get("deliveryNotes") || "").trim() || null

    await prisma.$transaction(async (tx) => {
        await tx.scrisoare.update({ where: { id: letterId }, data: { status: "LIVRAT" } })
        await tx.letterNgoFulfillment.upsert({
            where: { scrisoareId: letterId },
            create: {
                scrisoareId: letterId,
                deliveredAt,
                deliveryNotes,
                deliveredById: admin.id,
            },
            update: {
                deliveredAt,
                deliveryNotes,
                deliveredById: admin.id,
            },
        })
        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: admin.id,
                actionType: "NGO_DELIVERY_CONFIRMED",
                targetType: "SCRISOARE",
                targetId: letterId,
                metadata: JSON.stringify({ previous: "EXPEDIATA", next: "LIVRAT" }),
            },
        })
    })

    const proofFile = formData.get("proofFile")
    if (proofFile instanceof File && proofFile.size > 0) {
        const uploaded = await uploadNgoProof(letterId, formData)
        if (!uploaded.ok) return uploaded
    }

    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function uploadNgoProof(letterId: string, formData: FormData): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    if (loaded.letter.proofApproved) return { ok: false, error: "Dovada a fost deja aprobată." }
    await ensureFunded(loaded.letter)

    const providedUrl = String(formData.get("mediaUrl") || "").trim()
    const providedType = String(formData.get("mediaType") || "").trim()
    const file = formData.get("proofFile")
    let url = ""
    let type: "VIDEO" | "PHOTO" = "PHOTO"

    if (providedUrl && storedProofUrl(providedUrl)) {
        url = providedUrl
        type = isVideoProof(providedType, providedUrl) ? "VIDEO" : "PHOTO"
    } else if (file instanceof File && file.size > 0) {
        const isVideo = proofMediaType(file) === "VIDEO"
        const isImage = file.type.startsWith("image/") || (!isVideo && /\.(jpe?g|png|gif|webp|avif)$/i.test(file.name))
        if (!isVideo && !isImage) return { ok: false, error: "Sunt acceptate doar poze sau video." }
        if (!isVideo && file.size > IMAGE_LIMIT) return { ok: false, error: "Fișierul este prea mare. Încearcă o poză sub 4.5MB." }
        type = isVideo ? "VIDEO" : "PHOTO"
        url = await saveFile(file)
    } else {
        return { ok: false, error: "Încarcă o poză sau un video." }
    }

    if (!url || url.includes("placehold.co") || url.includes("text=Error") || url.includes("No+Storage")) {
        return { ok: false, error: "Dovada nu a putut fi salvată." }
    }

    const active = await prisma.proofMedia.findMany({
        where: { scrisoareId: letterId, moderationStatus: { in: ["PENDING", "APPROVED"] } },
        select: { type: true, url: true },
    })
    const activeVideos = active.filter((proof) => isVideoProof(proof.type, proof.url)).length
    const activeImages = active.length - activeVideos
    if (type === "VIDEO" && activeVideos >= MAX_PROOF_VIDEOS) return { ok: false, error: "Poți încărca un singur videoclip." }
    if (type === "PHOTO" && activeImages >= MAX_PROOF_IMAGES) return { ok: false, error: "Poți încărca maximum 3 imagini." }

    await prisma.proofMedia.create({
        data: { scrisoareId: letterId, url, type, moderationStatus: "PENDING" },
    })
    await logTransition(admin.id, letterId, "NGO_PROOF_UPLOADED", loaded.letter.status, loaded.letter.status)
    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function approveNgoProof(proofId: string): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    try {
        await approveProof(proofId)
        return { ok: true }
    } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "Dovada nu a putut fi aprobată." }
    }
}

export async function closeNgoLetter(letterId: string, formData: FormData): Promise<ActionResult> {
    const admin = await requireAdmin()
    if (!admin) return { ok: false, error: "Neautorizat." }
    const loaded = await loadEligibleLetter(letterId)
    if ("error" in loaded) return { ok: false, error: loaded.error }
    if (formData.get("confirmClose") !== "on") {
        return { ok: false, error: "Confirmă închiderea scrisorii." }
    }
    if (loaded.letter.status === "INCHIS" && loaded.letter.proofApproved) return { ok: true }
    if (loaded.letter.status === "INCHIS" && loaded.letter.ngoFulfillment?.awaitingProof) return { ok: true }
    if (!["LIVRAT", "INCHIS"].includes(loaded.letter.status) && !loaded.letter.proofApproved) {
        return { ok: false, error: "Închiderea este disponibilă după confirmarea livrării." }
    }

    const approvedProof = loaded.letter.proofs.some((proof) => proof.moderationStatus === "APPROVED")
    const previous = loaded.letter.status

    await prisma.$transaction(async (tx) => {
        if (approvedProof) {
            await tx.scrisoare.update({
                where: { id: letterId },
                data: {
                    status: "INCHIS",
                    moderationStatus: "fulfilled",
                    proofApproved: true,
                },
            })
            await tx.letterNgoFulfillment.upsert({
                where: { scrisoareId: letterId },
                create: { scrisoareId: letterId, closedAt: new Date(), closedById: admin.id, awaitingProof: false },
                update: { closedAt: new Date(), closedById: admin.id, awaitingProof: false },
            })
        } else {
            await tx.scrisoare.update({
                where: { id: letterId },
                data: { status: "INCHIS", proofApproved: false },
            })
            await tx.letterNgoFulfillment.upsert({
                where: { scrisoareId: letterId },
                create: { scrisoareId: letterId, closedAt: new Date(), closedById: admin.id, awaitingProof: true },
                update: { closedAt: new Date(), closedById: admin.id, awaitingProof: true },
            })
        }
        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: admin.id,
                actionType: approvedProof ? "NGO_LETTER_CLOSED" : "NGO_LETTER_CLOSED_AWAITING_PROOF",
                targetType: "SCRISOARE",
                targetId: letterId,
                metadata: JSON.stringify({ previous, next: "INCHIS", awaitingProof: !approvedProof }),
            },
        })
    })

    revalidateLetter(letterId, loaded.letter.slug)
    return { ok: true }
}

export async function ngoFinancialSnapshot(letterId: string) {
    const letter = await prisma.scrisoare.findUnique({
        where: { id: letterId },
        include: {
            ngoFulfillment: true,
            donations: { where: { status: "SUCCEEDED" }, select: { donorEmail: true } },
        },
    })
    if (!letter) return null
    const donorCount = new Set(letter.donations.map((donation) => donation.donorEmail.trim().toLowerCase())).size
    return {
        target: publicTargetAmount(letter),
        collected: Number(letter.collectedAmount),
        purchaseCost: letter.ngoFulfillment?.purchaseCost != null ? Number(letter.ngoFulfillment.purchaseCost) : null,
        donorCount,
    }
}
