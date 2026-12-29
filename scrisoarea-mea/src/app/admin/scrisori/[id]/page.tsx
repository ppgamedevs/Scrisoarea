import Link from "next/link"
import { archiveScrisoare, deleteScrisoare } from "@/app/actions/admin-actions"
import { getRemovableAdminLetterIds } from "@/lib/admin-letter-removal"
import { Button } from "@/components/ui/button"
import { getImpactAttributions } from "@/lib/impact"
import { saveImpactAttribution } from "@/app/actions/impact-actions"
import prisma from "@/lib/prisma"
import { notFound } from "next/navigation"
import { parseWishlistItems, sumSubmittedEstimates } from "@/lib/letter-items"
import { LetterModeration, normalizeModerationStatus, publicTargetAmount } from "@/lib/letter-moderation"
import AdminLetterModerationForm from "./moderation-form"
import { ExternalFulfillmentPanel } from "@/components/admin/external-fulfillment-panel"
import { NgoFulfillmentPanel } from "@/components/admin/ngo-fulfillment-panel"
import { isNgoFulfillmentEligible } from "@/lib/ngo-fulfillment"
import { getSurplusSettlementView } from "@/lib/surplus-settlement"
import { SurplusSettlementPanel } from "@/components/admin/surplus-settlement-panel"

export default async function AdminScrisoareDetail({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>
    searchParams: Promise<{ deleteError?: string }>
}) {
    const [{ id }, { deleteError }] = await Promise.all([params, searchParams])
    const letter = await prisma.scrisoare.findUnique({
        where: { id },
        include: {
            institution: true,
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: true,
            proofs: { orderBy: { createdAt: "desc" } },
            donations: { where: { status: "SUCCEEDED" }, select: { donorEmail: true } },
        },
    })

    if (!letter) notFound()

    const [credits, removable, surplusView] = await Promise.all([
        getImpactAttributions([id]),
        getRemovableAdminLetterIds([id]).catch(() => null),
        getSurplusSettlementView(id).catch(() => null),
    ])
    const canDelete = removable?.has(id) === true
    const moderation = normalizeModerationStatus(letter.moderationStatus)
    const activeTab = moderation === LetterModeration.EXTERNALLY_FULFILLED ? LetterModeration.FULFILLED : moderation
    const deleteErrorMessage =
        deleteError === "confirmation" ? "Codul nu corespunde. Scrisoarea nu a fost ștearsă."
        : deleteError === "protected" ? "Scrisoarea nu a fost ștearsă pentru că are istoric sau nu mai este eligibilă. Poți folosi arhivarea."
        : deleteError === "unavailable" ? "Nu am putut verifica dacă ștergerea este sigură. Scrisoarea nu a fost ștearsă."
        : null
    const credit = credits?.[0]
    const items = parseWishlistItems(letter.items)
    const submittedTarget =
        Number(letter.submittedTargetAmount) || sumSubmittedEstimates(items)
    const target = publicTargetAmount(letter)
    const collected = Number(letter.collectedAmount)
    const showFulfillment = isNgoFulfillmentEligible(letter)
    const history = showFulfillment
        ? await prisma.actionLog.findMany({
            where: { targetType: "SCRISOARE", targetId: id, actionType: { startsWith: "NGO_" } },
            orderBy: { createdAt: "asc" },
            select: { id: true, actionType: true, createdAt: true, metadata: true },
        })
        : []
    const donorCount = new Set(letter.donations.map((donation) => donation.donorEmail.trim().toLowerCase())).size
    const fundedTab = showFulfillment && !letter.proofApproved ? "finantate" : activeTab

    return (
        <div className="space-y-6">
            <Link href={`/admin/scrisori?tab=${encodeURIComponent(fundedTab)}`} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-2">
                Înapoi la listă
            </Link>
            {showFulfillment && (
                <div id="indeplinire">
                    <NgoFulfillmentPanel
                        letter={{
                            id: letter.id,
                            publicCode: letter.publicCode,
                            childFirstName: letter.childFirstName,
                            status: letter.status,
                            collected,
                            target,
                            proofApproved: letter.proofApproved,
                            purchaseCost: letter.ngoFulfillment?.purchaseCost != null ? Number(letter.ngoFulfillment.purchaseCost) : null,
                            purchaseDate: letter.ngoFulfillment?.purchaseDate?.toISOString().slice(0, 10) || "",
                            purchaseNotes: letter.ngoFulfillment?.purchaseNotes || "",
                            invoiceUrl: letter.ngoFulfillment?.invoiceUrl || null,
                            shippedAt: letter.ngoFulfillment?.shippedAt?.toISOString().slice(0, 10) || "",
                            deliveryMethod: letter.ngoFulfillment?.deliveryMethod || "",
                            courierName: letter.ngoFulfillment?.courierName || "",
                            awbNumber: letter.ngoFulfillment?.awbNumber || "",
                            shipmentNotes: letter.ngoFulfillment?.shipmentNotes || "",
                            deliveredAt: letter.ngoFulfillment?.deliveredAt?.toISOString().slice(0, 10) || "",
                            deliveryNotes: letter.ngoFulfillment?.deliveryNotes || "",
                            donorCount,
                            proofs: letter.proofs.map((proof) => ({
                                id: proof.id,
                                url: proof.url,
                                type: proof.type,
                                moderationStatus: proof.moderationStatus,
                            })),
                            history: history.map((item) => ({
                                id: item.id,
                                actionType: item.actionType,
                                createdAt: item.createdAt.toISOString(),
                                metadata: item.metadata,
                            })),
                        }}
                    />
                </div>
            )}
            {!showFulfillment && (
            <ExternalFulfillmentPanel
                preview={{
                    id: letter.id,
                    childFirstName: letter.childFirstName,
                    institutionName:
                        letter.institution.publicName || letter.institution.name,
                    target,
                    collected,
                    alreadyExternallyFulfilled:
                        letter.moderationStatus === "externally_fulfilled" ||
                        letter.status === "EXTERN_FULFILLED" ||
                        Boolean(letter.externallyFulfilledAt),
                    isFullyFunded: collected >= target && collected > 0,
                }}
            />
            )}
            {surplusView && <SurplusSettlementPanel letterId={id} view={surplusView} />}
            {credits !== null && (
                <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="font-semibold text-slate-900">Ce apare public pe pagina Impact</h2>
                    <p className="text-sm text-slate-600">
                        Completează numele doar dacă ai verificat cine a îndeplinit dorința și ai acordul persoanei să îl publici.
                        Lasă câmpul gol pentru afișare anonimă. Datele de plată nu sunt folosite la atribuire.
                    </p>
                    <form action={saveImpactAttribution.bind(null, id)} className="flex flex-wrap items-end gap-3">
                        <label className="grid gap-1 text-sm">
                            Numele public al binefăcătorului
                            <input name="displayName" maxLength={100} defaultValue={credit?.displayName || ""} className="rounded border border-slate-300 px-3 py-2" />
                        </label>
                        <label className="grid gap-1 text-sm">
                            Data livrării confirmate
                            <input name="deliveredAt" type="date" defaultValue={credit?.deliveredAt?.toISOString().slice(0, 10) || ""} className="rounded border border-slate-300 px-3 py-2" />
                        </label>
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                            <input name="permission" type="checkbox" defaultChecked={!!credit?.consentAt} /> Am acordul de publicare a numelui
                        </label>
                        <button className="rounded bg-teal-900 px-4 py-2 text-sm font-medium text-white">Salvează</button>
                    </form>
                </section>
            )}
            <AdminLetterModerationForm
                letter={{
                    id: letter.id,
                    childFirstName: letter.childFirstName,
                    childAge: letter.childAge,
                    childStory: letter.childStory,
                    category: letter.category,
                    partnerNotes: letter.partnerNotes,
                    adminNotes: letter.adminNotes,
                    originalImgUrl: letter.originalImgUrl,
                    mediaType: letter.mediaType,
                    publicCode: letter.publicCode,
                    moderationStatus: letter.moderationStatus,
                    submittedTargetAmount: submittedTarget,
                    approvedTargetAmount:
                        letter.approvedTargetAmount != null
                            ? Number(letter.approvedTargetAmount)
                            : null,
                    createdAt: letter.createdAt.toISOString(),
                    items,
                    institution: {
                        name: letter.institution.name,
                        cui: letter.institution.cui || "",
                        contactName: letter.institution.contactName,
                        contactEmail: letter.institution.contactEmail,
                    },
                }}
            />
            <section id="stergere" aria-labelledby="gestionare-scrisoare" className="scroll-mt-4 space-y-4 rounded-lg border border-slate-200 bg-white p-5">
                <h2 id="gestionare-scrisoare" className="font-semibold text-slate-900">Arhivare și ștergere</h2>
                {deleteErrorMessage && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{deleteErrorMessage}</p>}
                {moderation !== LetterModeration.ARCHIVED && (
                    <form action={archiveScrisoare.bind(null, id)} className="space-y-2">
                        <p className="text-sm text-slate-600">Arhivarea ascunde scrisoarea din listele publice și păstrează istoricul.</p>
                        <Button type="submit" variant="outline">Arhivează scrisoarea</Button>
                    </form>
                )}
                {canDelete ? (
                    <form action={deleteScrisoare.bind(null, id)} className="space-y-3 rounded-md border border-red-200 p-4">
                        <p className="text-sm text-slate-700">
                            Înregistrarea va fi eliminată definitiv din site. Fișierul încărcat nu este șters prin această acțiune.
                            Scrie codul <strong>{letter.publicCode}</strong> pentru confirmare.
                        </p>
                        <label className="grid gap-1 text-sm font-medium">
                            Codul scrisorii
                            <input name="confirmation" required maxLength={200} autoComplete="off" className="min-h-11 max-w-xs rounded-md border border-slate-300 px-3" />
                        </label>
                        <Button type="submit" variant="destructive">Șterge definitiv</Button>
                    </form>
                ) : (
                    <p className="text-sm text-slate-600">
                        {removable === null
                            ? "Eligibilitatea pentru ștergere nu poate fi verificată momentan."
                            : "Ștergerea definitivă nu este disponibilă pentru scrisorile cu istoric. Datele rămân păstrate."}
                    </p>
                )}
            </section>
        </div>
    )
}
