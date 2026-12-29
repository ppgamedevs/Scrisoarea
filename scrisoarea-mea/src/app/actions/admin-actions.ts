"use server"

import { after } from "next/server"
import { publishReviewedProofInTx } from "@/lib/publish-reviewed-proof"
import { processProofNotices } from "@/lib/proof-notifications"

import { revalidatePath } from "next/cache"
import prisma from "@/lib/prisma"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth"
import { removeUnencumberedAdminLetter } from "@/lib/admin-letter-removal"
import {
    amountExceedsMaxMessage,
    LetterModeration,
    MAX_APPROVED_TARGET_RON,
    MIN_APPROVED_TARGET_RON,
    normalizeModerationStatus,
    validateApproval,
} from "@/lib/letter-moderation"
import {
    parseWishlistItems,
    serializeWishlistItems,
    sumAdminApprovedPrices,
    sumSubmittedEstimates,
    type WishlistItem,
} from "@/lib/letter-items"

async function requireAdmin() {
    const session = await getSession()
    if (session?.role !== "ADMIN") throw new Error("Unauthorized")
    return session
}

function revalidateLetterViews(id: string, slug: string) {
    revalidatePath("/")
    revalidatePath("/admin/scrisori")
    revalidatePath(`/admin/scrisori/${id}`)
    revalidatePath("/scrisori")
    revalidatePath(`/scrisori/${slug || id}`)
    revalidatePath("/scrisori/categorie/[slug]", "page")
    revalidatePath("/scrisori/judet/[slug]", "page")
    revalidatePath("/partener/[slug]", "page")
    revalidatePath("/api/public/letters")
    revalidatePath("/api/public/facts")
    revalidatePath("/api/public/impact")
    revalidatePath("/impact")
    revalidatePath(`/impact/${id}`)
    revalidatePath("/fapte")
    revalidatePath("/sitemap.xml")
}

function parseItemsFromForm(formData: FormData): WishlistItem[] {
    const raw = formData.get("items") as string
    return parseWishlistItems(raw)
}

function parseApprovedTarget(formData: FormData): number | null {
    const raw = formData.get("approvedTargetAmount")
    if (raw === null || raw === undefined || String(raw).trim() === "") return null
    const n = Number(raw)
    return Number.isFinite(n) ? n : null
}

export async function saveLetterModeration(id: string, formData: FormData) {
    await requireAdmin()

    const childFirstName = String(formData.get("childFirstName") || "").trim()
    const childAge = Number(formData.get("childAge"))
    const childStory = String(formData.get("childStory") || "").trim()
    const category = String(formData.get("category") || "ALTCEVA")
    const adminNotes = String(formData.get("adminNotes") || "").trim() || null
    const items = parseItemsFromForm(formData)
    let approvedTarget = parseApprovedTarget(formData)

    const adminSum = sumAdminApprovedPrices(items)
    if ((approvedTarget == null || approvedTarget === 0) && adminSum > 0) {
        approvedTarget = Math.min(adminSum, MAX_APPROVED_TARGET_RON)
    }

    if (approvedTarget != null) {
        if (approvedTarget < MIN_APPROVED_TARGET_RON) {
            return { error: `Suma țintă trebuie să fie cel puțin ${MIN_APPROVED_TARGET_RON} lei.` }
        }
        if (approvedTarget > MAX_APPROVED_TARGET_RON) {
            return { error: amountExceedsMaxMessage(MAX_APPROVED_TARGET_RON) }
        }
    }

    const letter = await prisma.scrisoare.update({
        where: { id },
        select: { slug: true },
        data: {
            childFirstName: childFirstName || undefined,
            childAge: Number.isFinite(childAge) ? childAge : undefined,
            childStory,
            category,
            adminNotes,
            items: serializeWishlistItems(items),
            wishList: items.map((i) => i.name).join(", "),
            submittedTargetAmount: sumSubmittedEstimates(items),
            approvedTargetAmount: approvedTarget,
            ...(approvedTarget != null ? { targetAmount: approvedTarget } : {}),
        },
    })

    revalidateLetterViews(id, letter.slug)
}

export async function approveScrisoare(id: string, formData?: FormData) {
    const session = await requireAdmin()

    if (formData) {
        const saved = await saveLetterModeration(id, formData)
        if (saved?.error) return saved
    }

    const letter = await prisma.scrisoare.findUnique({ where: { id } })
    if (!letter) throw new Error("Scrisoare inexistentă")
    if (
        letter.proofApproved ||
        letter.moderationStatus === LetterModeration.FULFILLED ||
        letter.moderationStatus === LetterModeration.EXTERNALLY_FULFILLED
    ) {
        return { error: "Scrisoarea are dovada aprobată și rămâne la Îndeplinite." }
    }

    const items = parseWishlistItems(letter.items)
    const approvedTarget =
        letter.approvedTargetAmount != null ? Number(letter.approvedTargetAmount) : null

    const error = validateApproval({
        childStory: letter.childStory,
        itemsCount: items.length,
        approvedTargetAmount: approvedTarget,
    })
    if (error) return { error }

    const keepOperationalStatus = ["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT", "INCHIS", "FINALIZAT", "EXTERN_FULFILLED"].includes(letter.status)

    await prisma.scrisoare.update({
        where: { id },
        data: {
            moderationStatus: LetterModeration.APPROVED,
            status: keepOperationalStatus ? letter.status : "ACTIV",
            targetAmount: approvedTarget!,
            approvedTargetAmount: approvedTarget!,
            approvedAt: new Date(),
            approvedById: session.id,
            rejectionReason: null,
            rejectedAt: null,
            rejectedById: null,
        },
    })

    revalidatePath("/admin/scrisori")
    revalidatePath("/scrisori")
    revalidatePath(`/scrisori/${letter.slug}`)
    redirect("/admin/scrisori?tab=pending_review")
}

export async function rejectScrisoare(id: string, reason: string) {
    const session = await requireAdmin()
    const trimmed = reason?.trim()
    if (!trimmed) throw new Error("Motivul respingerii este obligatoriu.")

    const current = await prisma.scrisoare.findUnique({
        where: { id },
        select: { proofApproved: true, moderationStatus: true },
    })
    if (
        current?.proofApproved ||
        current?.moderationStatus === LetterModeration.FULFILLED ||
        current?.moderationStatus === LetterModeration.EXTERNALLY_FULFILLED
    ) {
        throw new Error("Scrisoarea îndeplinită nu poate fi respinsă.")
    }

    await prisma.scrisoare.update({
        where: { id },
        data: {
            moderationStatus: LetterModeration.REJECTED,
            rejectionReason: trimmed,
            rejectedAt: new Date(),
            rejectedById: session.id,
            status: "NOU",
        },
    })

    revalidatePath("/admin/scrisori")
    redirect("/admin/scrisori?tab=rejected")
}

export async function archiveScrisoare(id: string) {
    await requireAdmin()

    const letter = await prisma.scrisoare.update({
        where: { id },
        select: { slug: true },
        data: {
            moderationStatus: LetterModeration.ARCHIVED,
        },
    })

    revalidateLetterViews(id, letter.slug)
    redirect("/admin/scrisori?tab=archived")
}

export async function deleteScrisoare(id: string, formData: FormData) {
    const session = await requireAdmin()
    const detailPath = `/admin/scrisori/${encodeURIComponent(id)}`
    const confirmation = formData.get("confirmation")
    if (typeof confirmation !== "string" || confirmation.length > 200) {
        redirect(`${detailPath}?deleteError=confirmation#stergere`)
    }

    // Fail closed on database/transaction errors; never delete from a stale UI decision.
    let result: Awaited<ReturnType<typeof removeUnencumberedAdminLetter>>
    try {
        result = await removeUnencumberedAdminLetter(id, confirmation, session.id)
    } catch {
        redirect(`${detailPath}?deleteError=unavailable#stergere`)
    }
    if (result.kind === "missing") redirect("/admin/scrisori")
    if (result.kind !== "deleted") redirect(`${detailPath}?deleteError=${result.kind}#stergere`)

    revalidateLetterViews(id, result.slug)
    const tab = normalizeModerationStatus(result.moderationStatus)
    redirect(`/admin/scrisori?tab=${encodeURIComponent(tab)}&notice=deleted`)
}

export async function markLetterFulfilled(id: string) {
    await requireAdmin()
    const published = await prisma.$transaction(tx => publishReviewedProofInTx(tx, id))
    if (!published) throw new Error("Închiderea necesită o dovadă de livrare validă și aprobată și finalizarea moderării.")
    revalidateLetterViews(id, published.slug)
    if (published.newlyPublished) after(async () => { await processProofNotices(id).catch(() => console.error("[proof-email] deferred queue processing failed")) })
}
