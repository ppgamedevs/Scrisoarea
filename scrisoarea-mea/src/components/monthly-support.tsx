"use client"

import { useId, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { startMonthlySubscription } from "@/app/actions/subscribe"
import {
    isMonthlyAmount,
    MONTHLY_AMOUNTS,
    MONTHLY_AMOUNT_HELP,
    parseMonthlyAmountBani,
    type MonthlyAmount,
} from "@/lib/monthly-amounts"
import { cn } from "@/lib/utils"

export function MonthlySupportCard({ initialAmount = 25 }: { initialAmount?: number }) {
    const [option, setOption] = useState<MonthlyAmount | "custom">(
        isMonthlyAmount(initialAmount) ? initialAmount : "custom",
    )
    const [customAmount, setCustomAmount] = useState(
        () => isMonthlyAmount(initialAmount) ? "" : String(initialAmount).replace(".", ","),
    )
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [amountError, setAmountError] = useState(false)
    const amountId = useId()
    const helpId = useId()
    const headingId = useId()
    const options = [...MONTHLY_AMOUNTS, "custom" as const]

    async function start(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (loading) return
        setError("")
        setAmountError(false)
        const bani = option === "custom" ? parseMonthlyAmountBani(customAmount) : option * 100
        if (bani === null) {
            setAmountError(true)
            setError(MONTHLY_AMOUNT_HELP)
            return
        }

        setLoading(true)
        try {
            const result = await startMonthlySubscription(bani)
            if (result.success) {
                window.location.assign(result.url)
                return
            }
            setError(result.error)
        } catch {
            setError("Donația lunară nu a putut fi inițiată. Încearcă din nou.")
        }
        setLoading(false)
    }

    return (
        <section
            aria-labelledby={headingId}
            className="rounded-3xl border border-[var(--vph-clay)]/25 bg-[var(--vph-paper)] px-4 py-5 text-center text-[var(--vph-ink)] sm:px-10 sm:py-11"
        >
            <p className="mb-2 text-sm font-semibold text-[var(--vph-clay)] sm:mb-4">Sprijin lunar</p>
            <h2 id={headingId} className="mb-3 text-2xl font-semibold tracking-tight sm:mb-5 sm:text-4xl lg:text-5xl">
                Ajută-ne să ținem <em className="vph-handwritten-accent">lumina aprinsă.</em>
            </h2>
            <p className="mx-auto mb-4 max-w-2xl text-sm leading-relaxed text-[var(--vph-subtle)] sm:mb-7 sm:text-lg">
                100% din donațiile pentru scrisori merg direct la cadourile copiilor. Contribuția ta lunară separată acoperă funcționarea asociației: platformă, verificarea cazurilor și logistică.
            </p>

            <form onSubmit={start} aria-busy={loading}>
                <fieldset disabled={loading} className="mx-auto mb-6 max-w-xl">
                    <legend className="sr-only">Alege suma donației lunare</legend>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {options.map((value) => (
                            <Button
                                key={value}
                                type="button"
                                variant="outline"
                                aria-pressed={option === value}
                                onClick={() => {
                                    setOption(value)
                                    setError("")
                                    setAmountError(false)
                                }}
                                className={cn(
                                    "h-12 rounded-xl border px-3 text-sm font-semibold shadow-none focus-visible:ring-[var(--vph-clay)]",
                                    option === value
                                        ? "border-[var(--vph-clay)] bg-[var(--vph-clay)] text-white hover:bg-[var(--vph-clay)] hover:text-white"
                                        : "border-[var(--vph-control)] bg-transparent text-[var(--vph-ink)] hover:border-[var(--vph-clay)] hover:bg-[var(--vph-clay)]/8 hover:text-[var(--vph-clay)]",
                                )}
                            >
                                {value === "custom" ? "Altă sumă" : value + " Lei"}
                            </Button>
                        ))}
                    </div>
                    {option === "custom" && (
                        <div className="mx-auto mt-4 max-w-xs text-left">
                            <label htmlFor={amountId} className="block text-sm font-semibold">Suma lunară în lei</label>
                            <input
                                id={amountId}
                                type="text"
                                inputMode="decimal"
                                maxLength={7}
                                value={customAmount}
                                aria-describedby={helpId}
                                aria-invalid={amountError || undefined}
                                onChange={(event) => {
                                    setCustomAmount(event.target.value)
                                    setError("")
                                    setAmountError(false)
                                }}
                                placeholder="Ex. 35,50"
                                className="mt-2 h-12 w-full rounded-xl border border-[var(--vph-control)] bg-card px-3 text-[var(--vph-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vph-clay)]"
                            />
                            <p id={helpId} className="mt-2 text-sm text-[var(--vph-subtle)]">{MONTHLY_AMOUNT_HELP}</p>
                        </div>
                    )}
                </fieldset>
                <Button
                    type="submit"
                    size="lg"
                    disabled={loading}
                    className="min-h-12 h-auto w-full whitespace-normal rounded-full bg-[var(--vph-clay)] px-6 py-3 text-base font-semibold text-white hover:bg-[var(--vph-clay)]/90 focus-visible:ring-[var(--vph-clay)] sm:w-auto"
                >
                    {loading ? "Se deschide Stripe..." : "Activează Donația Lunară"}
                </Button>
                {error && <p role="alert" className="mt-3 text-sm font-semibold text-[var(--vph-clay)]">{error}</p>}
                <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--vph-subtle)]">
                    Donație lunară pentru funcționarea asociației, separată de cadourile copiilor. Poți opri oricând. Securizat prin Stripe.
                </p>
            </form>
        </section>
    )
}
