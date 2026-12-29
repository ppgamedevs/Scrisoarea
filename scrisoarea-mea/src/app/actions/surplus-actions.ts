"use server"

import { getSession } from "@/lib/auth"
import { settleSurplus } from "@/lib/surplus-settlement"
import { revalidatePath } from "next/cache"

export async function settleLetterSurplus(formData: FormData) {
    const admin = await getSession()
    if (admin?.role !== "ADMIN") return { ok: false as const, error: "Neautorizat." }
    const letterId = String(formData.get("letterId") || "")
    const raw = String(formData.get("actualCost") || "").trim()
    const actualCostBani = Math.round(Number(raw) * 100)
    if (!letterId || !raw || !/^\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isSafeInteger(actualCostBani) || actualCostBani < 0) return { ok: false as const, error: "Introdu costul real în lei, cu maximum două zecimale." }
    if (formData.get("confirmed") !== "1") return { ok: false as const, error: "Confirmă costul documentat și transferul surplusului eligibil." }
    try {
        const result = await settleSurplus({ letterId, adminId: admin.id, actualCostBani, receiptReference: String(formData.get("receiptReference") || "") })
        revalidatePath("/admin/fond")
        revalidatePath("/transparenta")
        revalidatePath(`/admin/scrisori/${letterId}`)
        revalidatePath(`/scrisori/${result.slug}`)
        return { ok: true as const, transferred: result.transferred, restricted: result.restricted }
    } catch (error) {
        console.error("[surplus] settlement failed", error)
        return { ok: false as const, error: error instanceof Error ? error.message : "Decontarea a eșuat." }
    }
}
