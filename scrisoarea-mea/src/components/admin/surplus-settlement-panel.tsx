"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { settleLetterSurplus } from "@/app/actions/surplus-actions"
import { formatCurrency } from "@/lib/utils"
import { planSurplus } from "@/lib/surplus-policy"

type View = {
    confirmedCashBani: number
    consentedCashBani: number
    transferredBani: number
    recordedCostBani: number | null
    blockedOtherTransfer: boolean
}

export function SurplusSettlementPanel({ letterId, view }: { letterId: string; view: View }) {
    const router = useRouter()
    const [cost, setCost] = useState(view.recordedCostBani === null ? "" : (view.recordedCostBani / 100).toFixed(2))
    const [reference, setReference] = useState("")
    const [confirmed, setConfirmed] = useState(false)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState("")
    let plan: ReturnType<typeof planSurplus> | null = null
    if (cost !== "" && /^\d+(?:\.\d{1,2})?$/.test(cost)) {
        try {
            plan = planSurplus({ ...view, actualGiftCostBani: Math.round(Number(cost) * 100), alreadyTransferredBani: view.transferredBani })
        } catch { /* The server also validates all amounts. */ }
    }
    async function submit() {
        setBusy(true);setMessage("")
        const formData = new FormData()
        formData.set("letterId", letterId)
        formData.set("actualCost", cost)
        formData.set("receiptReference", reference)
        formData.set("confirmed", confirmed ? "1" : "0")
        try {
            const result = await settleLetterSurplus(formData)
            if (!result.ok) setMessage(result.error)
            else {
                setMessage(`Transferat: ${formatCurrency(result.transferred)}. Rest fără acord de surplus: ${formatCurrency(result.restricted)}.`)
                setConfirmed(false)
                router.refresh()
            }
        } catch { setMessage("Verifică rezultatul în registrul fondului înainte de a reîncerca.") }
        finally { setBusy(false) }
    }
    return (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-900">Decont și surplus după livrare</h2>
            <p className="text-sm text-slate-600">Dovada este aprobată. Introdu costul documentat suportat din contribuții pentru cadou (0 lei dacă a fost acoperit integral extern). Doar surplusul plăților live cu acord explicit poate deveni disponibil în fond. Sumele fără acord rămân rezervate; eventualele plăți întârziate pot fi decontate ulterior.</p>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
                <p>Plăți live înregistrate: <strong>{formatCurrency(view.confirmedCashBani / 100)}</strong></p>
                <p>Cu acord de surplus: <strong>{formatCurrency(view.consentedCashBani / 100)}</strong></p>
                <p>Transferat: <strong>{formatCurrency(view.transferredBani / 100)}</strong></p>
            </div>
            {view.blockedOtherTransfer ? <p className="text-sm text-amber-900">Există alt transfer din această scrisoare. Decontarea automată este blocată pentru a evita dubla alocare.</p> : (
                <>
                    <label className="grid gap-1 text-sm font-medium">Cost real (lei)
                        <input type="number" min="0" step="0.01" value={cost} disabled={view.recordedCostBani !== null || busy} onChange={e => setCost(e.target.value)} className="min-h-11 w-full max-w-xs rounded border px-3" />
                    </label>
                    {view.recordedCostBani === null && <label className="grid gap-1 text-sm font-medium">Referința documentului justificativ
                        <input type="text" maxLength={500} value={reference} onChange={e => setReference(e.target.value)} placeholder="Bon/factură, dată și număr" className="min-h-11 w-full rounded border px-3" />
                    </label>}
                    {plan && <div className="rounded border bg-slate-50 p-3 text-sm">Surplus eligibil estimat: <strong>{formatCurrency(plan.transferableBani / 100)}</strong>. Neutilizat fără acord: {formatCurrency(plan.restrictedRemainderBani / 100)}. Plățile vor fi reverificate în Stripe.</div>}
                    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>Confirm costul documentat și autoriz transferul exclusiv al surplusului eligibil în fond.</span></label>
                    <button type="button" disabled={busy || !confirmed || !plan || (view.recordedCostBani === null && reference.trim().length < 5)} onClick={submit} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Verificăm plățile…" : "Înregistrează decontul și surplusul"}</button>
                </>
            )}
            {message && <p role="status" className="text-sm">{message}</p>}
        </section>
    )
}
