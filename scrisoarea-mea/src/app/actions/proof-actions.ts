"use server"

import { getSession } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { isVideoProof, MAX_PROOF_IMAGES, MAX_PROOF_VIDEOS, proofMediaType } from "@/lib/proof-media"
import { saveFile } from "@/lib/storage"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { publishReviewedProofInTx } from "@/lib/publish-reviewed-proof"
import { processProofNotices } from "@/lib/proof-notifications"
import { publicProofUrl } from "@/lib/impact-display"
import { redirect } from "next/navigation"

const IMAGE_LIMIT = 4.5 * 1024 * 1024

function refreshPublishedProof(scrisoareId: string, slug: string | null) {
    revalidatePath("/")
    revalidatePath("/fapte")
    revalidatePath("/impact")
    revalidatePath(`/impact/${scrisoareId}`)
    revalidatePath("/scrisori")
    revalidatePath(`/scrisori/${scrisoareId}`)
    if (slug) revalidatePath(`/scrisori/${slug}`)
}

function processAfterReview(letterId: string, published: { slug: string | null; newlyPublished: boolean } | null) {
    if (!published) return
    refreshPublishedProof(letterId, published.slug)
    if (published.newlyPublished) after(async () => { await processProofNotices(letterId).catch(() => console.error("[proof-email] deferred queue processing failed")) })
}

function storedProofUrl(value: string) {
    if (value.startsWith("/uploads/")) return true
    try {
        const url = new URL(value)
        return url.protocol === "https:" || url.protocol === "http:"
    } catch {
        return false
    }
}

export async function uploadProofAction(scrisoareId: string, formData: FormData) {
    const session = await getSession()
    if (session?.role !== "PARTNER" || !session.institutionId) throw new Error("Unauthorized")
    if (!session.emailVerified) throw new Error("Email neverificat.")

    const letter = await prisma.scrisoare.findUnique({ where: { id: scrisoareId } })
    if (!letter || letter.institutionId !== session.institutionId) {
        throw new Error("Nu aveți acces la această scrisoare.")
    }

    const institution = await prisma.institution.findUnique({
        where: { id: session.institutionId },
        select: { verified: true, disabledAt: true },
    })
    if (!institution?.verified || institution.disabledAt) throw new Error("Instituția nu este aprobată.")
    if (letter.proofApproved) throw new Error("Dovada a fost deja aprobată pentru această scrisoare.")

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
        if (!isVideo && !isImage) throw new Error("Sunt acceptate doar poze sau video.")
        if (!isVideo && file.size > IMAGE_LIMIT) {
            throw new Error("Fișierul este prea mare. Încearcă o poză sub 4.5MB sau un video mai scurt.")
        }
        if (isVideo && file.size > IMAGE_LIMIT) {
            throw new Error("Video-ul este prea mare pentru încărcarea directă. Încearcă un fișier mai scurt.")
        }
        type = isVideo ? "VIDEO" : "PHOTO"
        url = await saveFile(file)
    } else {
        throw new Error("Încarcă o poză sau un video.")
    }

    if (!url || url.includes("placehold.co") || url.includes("text=Error") || url.includes("No+Storage")) {
        throw new Error("Dovada nu a putut fi salvată. Încearcă din nou.")
    }

    const active = await prisma.proofMedia.findMany({
        where: { scrisoareId, moderationStatus: { in: ["PENDING", "APPROVED"] } },
        select: { type: true, url: true },
    })
    const activeVideos = active.filter((proof) => isVideoProof(proof.type, proof.url)).length
    const activeImages = active.length - activeVideos
    if (type === "VIDEO" && activeVideos >= MAX_PROOF_VIDEOS) {
        throw new Error("Poți încărca un singur videoclip.")
    }
    if (type === "PHOTO" && activeImages >= MAX_PROOF_IMAGES) {
        throw new Error("Poți încărca maximum 3 imagini.")
    }

    await prisma.proofMedia.create({
        data: {
            scrisoareId,
            url,
            type,
            moderationStatus: "PENDING",
        },
    })

    revalidatePath(`/partner/scrisori/${scrisoareId}`)
    revalidatePath(`/partner/scrisori/${scrisoareId}/proof`)
    revalidatePath("/admin/proofs")
    redirect(`/partner/scrisori/${scrisoareId}/proof`)
}

export async function approveProof(proofId: string) {
    const session = await getSession()
    if (session?.role !== 'ADMIN') throw new Error("Unauthorized")

    const { proof, published } = await prisma.$transaction(async tx => {
        const candidate = await tx.proofMedia.findUnique({ where: { id: proofId }, select: { url: true, scrisoare: { select: { moderationStatus: true, institution: { select: { disabledAt: true } } } } } })
        if (!candidate || !publicProofUrl(candidate.url) || candidate.scrisoare.institution.disabledAt ||
            ["archived", "rejected", "draft", "pending_review"].includes(candidate.scrisoare.moderationStatus)) {
            throw new Error("Dovada nu poate fi aprobată pentru această scrisoare.")
        }
        const proof = await tx.proofMedia.update({ where: { id: proofId }, data: { moderationStatus: "APPROVED" } })
        const published = await publishReviewedProofInTx(tx, proof.scrisoareId)
        return { proof, published }
    })
    processAfterReview(proof.scrisoareId, published)

    revalidatePath("/admin/proofs")
    revalidatePath("/admin/scrisori")
    revalidatePath(`/admin/scrisori/${proof.scrisoareId}`)
    revalidatePath(`/partner/scrisori/${proof.scrisoareId}/proof`)
    revalidatePath("/impact")
    revalidatePath(`/impact/${proof.scrisoareId}`)
}

export async function rejectProof(proofId: string, reason: string) {
    const session = await getSession()
    if (session?.role !== 'ADMIN') throw new Error("Unauthorized")

    const { proof, published } = await prisma.$transaction(async tx => {
        const proof = await tx.proofMedia.update({ where: { id: proofId }, data: { moderationStatus: "REJECTED", rejectReason: reason } })
        const published = await publishReviewedProofInTx(tx, proof.scrisoareId)
        return { proof, published }
    })
    processAfterReview(proof.scrisoareId, published)

    revalidatePath("/admin/proofs")
    revalidatePath(`/partner/scrisori/${proof.scrisoareId}/proof`)
}
