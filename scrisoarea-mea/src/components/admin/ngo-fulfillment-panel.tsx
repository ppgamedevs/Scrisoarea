"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
import {
    approveNgoProof,
    closeNgoLetter,
    confirmNgoDelivery,
    confirmNgoShipment,
    saveNgoPurchase,
    startNgoPurchase,
    uploadNgoProof,
} from "@/app/actions/ngo-fulfillment-actions"
import { adminStatusTone, DELIVERY_METHODS, financialSummary, publicFulfillmentLabel } from "@/lib/ngo-fulfillment"

const HISTORY_LABELS: Record<string, string> = {
    NGO_PURCHASE_STARTED: "Achiziția a început",
    NGO_PURCHASE_RECORDED: "Achiziția a fost înregistrată",
    NGO_SHIPMENT_CONFIRMED: "Expedierea a fost confirmată",
    NGO_DELIVERY_CONFIRMED: "Livrarea a fost confirmată",
    NGO_PROOF_UPLOADED: "Dovadă încărcată",
    NGO_LETTER_CLOSED: "Scrisoarea a fost închisă",
    NGO_LETTER_CLOSED_AWAITING_PROOF: "Scrisoarea a fost închisă, în așteptarea dovezii",
    NGO_GIFT_DISPATCH_EMAIL: "Donatorii au fost anunțați de expediere",
}

type Proof = { id: string; url: string; type: string; moderationStatus: string }
type History = { id: string; actionType: string; createdAt: string; metadata: string | null }

const STEPS = [
    { key: "FINANTAT", label: "Finanțată" },
    { key: "IN_ACHIZITIE", label: "În achiziție" },
    { key: "EXPEDIATA", label: "Expediată" },
    { key: "LIVRAT", label: "Livrată" },
    { key: "INCHIS", label: "Închisă" },
]

function stepIndex(status: string) {
    const index = STEPS.findIndex((step) => step.key === status)
    return index < 0 ? 0 : index
}

export function NgoFulfillmentPanel({
    letter,
}: {
    letter: {
        id: string
        publicCode: string
        childFirstName: string
        status: string
        collected: number
        target: number
        proofApproved: boolean
        purchaseCost: number | null
        purchaseDate: string
        purchaseNotes: string
        invoiceUrl: string | null
        shippedAt: string
        deliveryMethod: string
        courierName: string
        awbNumber: string
        shipmentNotes: string
        deliveredAt: string
        deliveryNotes: string
        donorCount: number
        proofs: Proof[]
        history: History[]
    }
}) {
    const router = useRouter()
    const [pending, startTransition] = useTransition()
    const [message, setMessage] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [shipOpen, setShipOpen] = useState(false)
    const [closeOpen, setCloseOpen] = useState(false)
    const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
    const summary = financialSummary({
        target: letter.target,
        collected: letter.collected,
        purchaseCost: letter.purchaseCost,
        donorCount: letter.donorCount,
    })
    const current = stepIndex(letter.status === "ACTIV" ? "FINANTAT" : letter.status)
    const label = publicFulfillmentLabel(letter) || "Finanțată — Obiectiv atins"

    function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) {
        setError(null)
        setMessage(null)
        startTransition(async () => {
            const result = await action()
            if (!result.ok) setError(result.error)
            else {
                setMessage(success)
                setShipOpen(false)
                setCloseOpen(false)
                router.refresh()
            }
        })
    }

    return (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">Gestionarea îndeplinirii</h2>
                    <p className="mt-1 text-sm text-slate-600">{label}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${adminStatusTone(letter.status, letter.status === "INCHIS" && !letter.proofApproved)}`}>
                    {publicFulfillmentLabel(letter) || "Finanțată — Obiectiv atins"}
                </span>
            </div>

            <ol className="grid grid-cols-2 gap-2 md:grid-cols-5">
                {STEPS.map((step, index) => (
                    <li
                        key={step.key}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                            index <= current ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-slate-50 text-slate-500"
                        }`}
                    >
                        {step.label}
                    </li>
                ))}
            </ol>

            <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
                <div><dt className="text-slate-500">Suma necesară</dt><dd className="font-semibold">{formatCurrency(summary.needed)}</dd></div>
                <div><dt className="text-slate-500">Suma colectată</dt><dd className="font-semibold">{formatCurrency(summary.collected)}</dd></div>
                <div><dt className="text-slate-500">Costul real al achiziției</dt><dd className="font-semibold">{summary.actualCost != null ? formatCurrency(summary.actualCost) : "—"}</dd></div>
                <div><dt className="text-slate-500">Surplus disponibil</dt><dd className="font-semibold">{formatCurrency(summary.surplus)}</dd></div>
                <div><dt className="text-slate-500">Donatori confirmați</dt><dd className="font-semibold">{summary.donorCount}</dd></div>
            </dl>
            <p className="text-xs text-slate-500">Surplusul rămâne evidențiat aici. Închiderea scrisorii nu transferă automat bani în fondul general.</p>

            {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {message && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

            {(letter.status === "FINANTAT" || letter.status === "ACTIV") && (
                <div className="space-y-3">
                    <p className="text-sm text-slate-700">Obiectivul de donații a fost atins. Scrisoarea este pregătită pentru achiziționarea produselor.</p>
                    <div className="flex flex-wrap gap-2">
                        <Button disabled={pending} onClick={() => run(() => startNgoPurchase(letter.id), "Achiziția a început.")}>
                            {pending ? "Se salvează…" : "Începe achiziția"}
                        </Button>
                        <Button type="button" variant="outline" disabled={pending} onClick={() => setShipOpen(true)}>
                            Marchează ca expediată
                        </Button>
                    </div>
                </div>
            )}

            {letter.status === "IN_ACHIZITIE" && (
                <form
                    className="grid gap-3 md:grid-cols-2"
                    onSubmit={(event) => {
                        event.preventDefault()
                        const formData = new FormData(event.currentTarget)
                        run(() => saveNgoPurchase(letter.id, formData), "Achiziția a fost înregistrată.")
                    }}
                >
                    <label className="grid gap-1 text-sm">Cost real
                        <input name="purchaseCost" type="number" min="0" step="0.01" defaultValue={letter.purchaseCost ?? ""} className="min-h-11 rounded-md border px-3" />
                    </label>
                    <label className="grid gap-1 text-sm">Data achiziției
                        <input name="purchaseDate" type="date" defaultValue={letter.purchaseDate} className="min-h-11 rounded-md border px-3" />
                    </label>
                    <label className="grid gap-1 text-sm md:col-span-2">Observații interne
                        <textarea name="purchaseNotes" defaultValue={letter.purchaseNotes} className="min-h-20 rounded-md border px-3 py-2" />
                    </label>
                    <label className="grid gap-1 text-sm md:col-span-2">Factură sau chitanță (opțional, privat)
                        <input name="invoiceFile" type="file" accept="image/*,.pdf" className="text-sm" />
                    </label>
                    {letter.invoiceUrl && <p className="text-xs text-slate-500 md:col-span-2">Document intern salvat.</p>}
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                        <Button type="submit" variant="outline" disabled={pending}>{pending ? "Se salvează…" : "Salvează achiziția"}</Button>
                        <Button type="button" disabled={pending} onClick={() => setShipOpen(true)}>Marchează ca expediată</Button>
                    </div>
                </form>
            )}

            {letter.status === "EXPEDIATA" && (
                <form
                    className="grid gap-3"
                    onSubmit={(event) => {
                        event.preventDefault()
                        run(() => confirmNgoDelivery(letter.id, new FormData(event.currentTarget)), "Livrarea a fost confirmată.")
                    }}
                >
                    <label className="grid gap-1 text-sm">Data livrării
                        <input name="deliveredAt" type="date" defaultValue={today} className="min-h-11 max-w-xs rounded-md border px-3" />
                    </label>
                    <label className="grid gap-1 text-sm">Observații interne
                        <textarea name="deliveryNotes" className="min-h-20 rounded-md border px-3 py-2" />
                    </label>
                    <label className="grid gap-1 text-sm">Dovadă foto sau video (opțional)
                        <input name="proofFile" type="file" accept="image/*,video/*" />
                    </label>
                    <Button type="submit" disabled={pending}>{pending ? "Se salvează…" : "Confirmă livrarea"}</Button>
                </form>
            )}

            {(letter.status === "LIVRAT" || (letter.status === "INCHIS" && !letter.proofApproved)) && (
                <div className="space-y-3">
                    <form
                        className="flex flex-wrap items-end gap-2"
                        onSubmit={(event) => {
                            event.preventDefault()
                            run(() => uploadNgoProof(letter.id, new FormData(event.currentTarget)), "Dovada a fost încărcată și așteaptă aprobarea.")
                        }}
                    >
                        <label className="grid gap-1 text-sm">Adaugă dovadă
                            <input name="proofFile" type="file" accept="image/*,video/*" required />
                        </label>
                        <Button type="submit" variant="outline" disabled={pending}>Încarcă dovada</Button>
                    </form>
                    {letter.status === "LIVRAT" && (
                        <Button disabled={pending} onClick={() => setCloseOpen(true)}>Închide scrisoarea</Button>
                    )}
                </div>
            )}

            {letter.proofs.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-sm font-semibold">Dovezi încărcate</h3>
                    {letter.proofs.map((proof) => (
                        <div key={proof.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm">
                            <a href={proof.url} className="underline" target="_blank" rel="noreferrer">Vezi dovada</a>
                            <span>{proof.moderationStatus}</span>
                            {proof.moderationStatus === "PENDING" && (
                                <Button size="sm" disabled={pending} onClick={() => run(() => approveNgoProof(proof.id), "Dovada a fost aprobată.")}>
                                    Aprobă dovada
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {letter.history.length > 0 && (
                <div>
                    <h3 className="mb-2 text-sm font-semibold">Istoric operațional</h3>
                    <ol className="space-y-1 text-xs text-slate-600">
                        {letter.history.map((item) => (
                            <li key={item.id}>{new Date(item.createdAt).toLocaleString("ro-RO")} · {HISTORY_LABELS[item.actionType] || item.actionType}</li>
                        ))}
                    </ol>
                </div>
            )}

            {shipOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-4 md:items-center">
                    <form
                        className="w-full max-w-lg space-y-3 rounded-xl bg-white p-5"
                        onSubmit={(event) => {
                            event.preventDefault()
                            run(() => confirmNgoShipment(letter.id, new FormData(event.currentTarget)), "Expedierea a fost confirmată.")
                        }}
                    >
                        <h3 className="text-lg font-semibold">Confirmă expedierea</h3>
                        <label className="grid gap-1 text-sm">Data expedierii
                            <input name="shippedAt" type="date" required defaultValue={today} className="min-h-11 rounded-md border px-3" />
                        </label>
                        <label className="grid gap-1 text-sm">Metoda de livrare
                            <select name="deliveryMethod" required className="min-h-11 rounded-md border px-3" defaultValue="COURIER">
                                {DELIVERY_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                            </select>
                        </label>
                        <label className="grid gap-1 text-sm">Firma de curierat
                            <input name="courierName" className="min-h-11 rounded-md border px-3" />
                        </label>
                        <label className="grid gap-1 text-sm">Număr AWB
                            <input name="awbNumber" className="min-h-11 rounded-md border px-3" />
                        </label>
                        <label className="grid gap-1 text-sm">Observații interne
                            <textarea name="shipmentNotes" className="min-h-16 rounded-md border px-3 py-2" />
                        </label>
                        <label className="flex items-start gap-2 text-sm">
                            <input name="confirmShipment" type="checkbox" required className="mt-1" />
                            Confirm că produsele solicitate au fost achiziționate și expediate către beneficiar.
                        </label>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setShipOpen(false)}>Anulează</Button>
                            <Button type="submit" disabled={pending}>{pending ? "Se salvează…" : "Confirmă expedierea"}</Button>
                        </div>
                    </form>
                </div>
            )}

            {closeOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-4 md:items-center">
                    <form
                        className="w-full max-w-lg space-y-3 rounded-xl bg-white p-5"
                        onSubmit={(event) => {
                            event.preventDefault()
                            run(() => closeNgoLetter(letter.id, new FormData(event.currentTarget)), "Scrisoarea a fost închisă.")
                        }}
                    >
                        <h3 className="text-lg font-semibold">Închide scrisoarea</h3>
                        <p className="text-sm text-slate-600">{letter.publicCode} · {letter.childFirstName}</p>
                        <p className="text-sm">Total colectat: {formatCurrency(letter.collected)}</p>
                        <p className="text-sm">Cost real: {letter.purchaseCost != null ? formatCurrency(letter.purchaseCost) : "neînregistrat"}</p>
                        <p className="text-sm">Expediere: {letter.shippedAt || "—"} · Livrare: {letter.deliveredAt || "—"}</p>
                        {letter.proofs[0] && <a href={letter.proofs[0].url} className="text-sm underline" target="_blank" rel="noreferrer">Previzualizează dovada</a>}
                        <p className="text-sm font-medium">Confirmi că dorința copilului a fost îndeplinită și că această scrisoare poate fi închisă definitiv?</p>
                        {!letter.proofs.some((proof) => proof.moderationStatus === "APPROVED") && (
                            <p className="text-xs text-amber-800">Fără dovadă aprobată, scrisoarea trece în așteptarea dovezii și nu apare ca livrare verificată public.</p>
                        )}
                        <input type="hidden" name="confirmClose" value="on" />
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setCloseOpen(false)}>Anulează</Button>
                            <Button type="submit" disabled={pending}>{pending ? "Se salvează…" : "Confirmă închiderea"}</Button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    )
}
