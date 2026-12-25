"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatCurrency } from "@/lib/utils"
import { startStripeDonation } from "@/app/actions/donate"
import { amountExceedsMaxMessage, MAX_APPROVED_TARGET_RON } from "@/lib/letter-moderation"
import { SURPLUS_POLICY_TEXT, SURPLUS_POLICY_VERSION } from "@/lib/surplus-policy"

export default function DonationModule({
    scrisoareId,
    remainingAmount,
    isFullyFunded,
    userEmail,
    userRole
}: {
    scrisoareId: string,
    remainingAmount: number,
    isFullyFunded: boolean,
    userEmail?: string | null,
    userRole?: string | null
}) {
    const [customAmount, setCustomAmount] = useState<string>("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [isAnonymous, setIsAnonymous] = useState(false)
    const [surplusConsent, setSurplusConsent] = useState(false)
    const [firstName, setFirstName] = useState("")
    const [lastName, setLastName] = useState("")
    const [email, setEmail] = useState(userEmail || "")

    const payableMax = MAX_APPROVED_TARGET_RON
    const presets = [50, 100, 200]
    const integralAmount = remainingAmount >= 5 && remainingAmount <= payableMax ? remainingAmount : null

    const handleDonate = async () => {
        setLoading(true)
        setError("")
        try {
            const amount = Number(customAmount)
            if (!amount || amount < 5) throw new Error("Minim 5 RON")
            if (amount > MAX_APPROVED_TARGET_RON) {
                toast.warning(amountExceedsMaxMessage(), { id: "amount-limit" })
                setLoading(false)
                return
            }
            if (!surplusConsent) throw new Error("Confirmă acordul pentru utilizarea surplusului.")
            if (!isAnonymous && (!firstName.trim() || !lastName.trim() || !email.trim())) {
                throw new Error("Completează prenumele, numele și emailul, sau bifează donația anonimă.")
            }

            const formData = new FormData()
            formData.append("amount", amount.toString())
            formData.append("scrisoareId", scrisoareId)
            formData.append("isAnonymous", isAnonymous ? "1" : "0")
            formData.append("surplusConsent", SURPLUS_POLICY_VERSION)
            formData.append("firstName", firstName)
            formData.append("lastName", lastName)
            formData.append("email", email)

            const result = await startStripeDonation(formData)
            if (!result.success) {
                throw new Error(result.error)
            }
            window.location.assign(result.url)
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : "Plata nu a putut fi inițiată."
            const raw = message.startsWith("0:") || message.includes('{"digest"') || message.includes('{"a":')
                ? "A apărut o eroare. Verifică suma și încearcă din nou."
                : message
            if (raw.includes("depășește maximum")) {
                toast.warning(raw, { id: "amount-limit" })
            }
            setError(raw)
            setLoading(false)
        }
    }

    const handlePreset = (val: number) => {
        setCustomAmount(val.toString())
    }

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.value === "") {
            setCustomAmount("")
            return
        }
        let val = Number(e.target.value)
        if (!Number.isFinite(val)) return
        if (val > MAX_APPROVED_TARGET_RON) {
            toast.warning(amountExceedsMaxMessage(), { id: "amount-limit" })
            val = MAX_APPROVED_TARGET_RON
        }
        setCustomAmount(val.toString())
    }

    if (userRole === "PARTNER") {
        return null
    }


    return (
        <div id="donation-form" className="scroll-mt-20 space-y-3 text-foreground md:space-y-6">
            <div className="max-md:hidden">
                <p className="mb-2 text-sm font-bold uppercase tracking-widest text-muted-foreground">Trimite un cadou</p>
                <div className="mb-1 text-3xl font-black text-foreground md:mb-2 md:text-4xl">
                    {isFullyFunded ? "Ținta a fost atinsă" : formatCurrency(remainingAmount)}
                </div>
                <p className="text-sm text-muted-foreground">
                    {isFullyFunded ? "Poți contribui în continuare până la confirmarea livrării. Cadoul are prioritate, iar surplusul neutilizat ajută alte dorințe." : "mai sunt necesari pentru a îndeplini complet această dorință."}
                </p>
            </div>
            <p className="text-sm text-muted-foreground md:hidden">
                {isFullyFunded ? "Ținta este atinsă. Poți contribui în continuare; surplusul neutilizat ajută alte dorințe." : `Alege o sumă. Mai sunt necesari ${formatCurrency(remainingAmount)}.`}
            </p>

            <div className="grid grid-cols-3 gap-2">
                {presets.map((preset) => (
                    <Button
                        key={preset}
                        variant={Number(customAmount) === preset ? "default" : "outline"}
                        aria-pressed={Number(customAmount) === preset}
                        className={`min-h-[44px] ${Number(customAmount) === preset ? "bg-primary text-primary-foreground hover:bg-[var(--vph-clay-hover)]" : "border-[var(--vph-control)] hover:bg-secondary hover:text-foreground"}`}
                        onClick={() => handlePreset(preset)}
                    >
                        {preset} LEI
                    </Button>
                ))}
                {integralAmount !== null && !presets.includes(integralAmount) && (
                    <Button
                        variant={Number(customAmount) === integralAmount ? "default" : "outline"}
                        aria-pressed={Number(customAmount) === integralAmount}
                        className={`min-h-[44px] ${Number(customAmount) === integralAmount ? "bg-primary text-primary-foreground hover:bg-[var(--vph-clay-hover)]" : "border-[var(--vph-control)] hover:bg-secondary hover:text-foreground"}`}
                        onClick={() => handlePreset(integralAmount)}
                    >
                        Integral
                    </Button>
                )}
            </div>

            <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Sau introdu o altă sumă</label>
                <div className="relative">
                    <Input
                        type="number"
                        placeholder="Ex: 50"
                        value={customAmount}
                        onChange={handleInputChange}
                        min={5}
                        max={payableMax}
                        className="pr-12 text-lg"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">RON</span>
                </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 md:p-4">
                <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
                />
                <span>
                    <span className="block text-sm font-semibold text-slate-800">Donează anonim</span>
                    <span className="block text-sm text-slate-500 mt-1">
                        Numele tău nu apare pe site. Emailul rămâne opțional, doar pentru chitanță.
                    </span>
                </span>
            </label>

            <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-3 md:p-4">
                {isAnonymous ? (
                    <>
                        <p className="text-sm font-medium text-slate-700">Chitanță (opțional)</p>
                        <Input
                            placeholder="Email, dacă vrei chitanța"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                        />
                        <p className="text-xs text-slate-500">
                            Fără email, Stripe îți poate cere unul pe pagina de plată pentru chitanța lor. Nu îl publicăm.
                        </p>
                    </>
                ) : (
                    <>
                        <p className="text-sm font-medium text-slate-700">Detalii pentru chitanță</p>
                        <div className="grid grid-cols-2 gap-3">
                            <Input
                                placeholder="Prenume"
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                autoComplete="given-name"
                            />
                            <Input
                                placeholder="Nume"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                autoComplete="family-name"
                            />
                        </div>
                        <Input
                            placeholder="Email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                        />
                    </>
                )}
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3 md:p-4">
                <input type="checkbox" checked={surplusConsent} onChange={(e) => setSurplusConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-primary" required />
                <span className="text-sm leading-relaxed text-foreground">
                    <span className="block font-semibold">Sunt de acord cu utilizarea surplusului</span>
                    {SURPLUS_POLICY_TEXT}{" "}
                    <a href="/transparenta#fondul-pentru-alte-dorinte" className="font-semibold text-primary underline underline-offset-2">Vezi fondul.</a>
                </span>
            </label>
            {error && (
                <div className="text-red-600 text-sm bg-red-50 p-3 rounded-lg border border-red-100 flex gap-2 items-center">
                    <span>⚠</span> {error}
                </div>
            )}

            <Button
                className="h-12 w-full rounded-xl bg-primary text-base text-primary-foreground shadow-md shadow-blue-200/70 transition-colors hover:bg-[var(--vph-clay-hover)] md:h-14 md:text-lg"
                onClick={handleDonate}
                disabled={loading || !customAmount || Number(customAmount) < 5 || !surplusConsent}
            >
                {loading ? "Se procesează..." : "Donează"}
            </Button>


            <p className="text-xs text-slate-400 text-center flex items-center justify-center gap-1">
                <span className="text-green-500">🔒</span> Plată securizată prin Stripe.
            </p>
        </div>
    )
}
