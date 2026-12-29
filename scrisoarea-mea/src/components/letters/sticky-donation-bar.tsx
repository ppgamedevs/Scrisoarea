"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"

type StickyDonationBarProps = {
    remainingAmount: number
    eligible: boolean
    statusLabel: string
    ctaLabel: string
    targetId?: string
}

export function StickyDonationBar({
    remainingAmount,
    eligible,
    statusLabel,
    ctaLabel,
    targetId = "donation-form",
}: StickyDonationBarProps) {
    const [visible, setVisible] = useState(true)
    const [keyboardOpen, setKeyboardOpen] = useState(false)

    useEffect(() => {
        const target = document.getElementById(targetId)
        if (!target) return

        const observer = new IntersectionObserver(
            ([entry]) => setVisible(!entry.isIntersecting),
            { rootMargin: "0px 0px -20% 0px", threshold: 0.15 }
        )
        observer.observe(target)
        return () => observer.disconnect()
    }, [targetId])

    useEffect(() => {
        const viewport = window.visualViewport
        if (!viewport) return
        function onResize() {
            const currentViewport = window.visualViewport
            if (!currentViewport) return
            setKeyboardOpen(currentViewport.height < window.innerHeight - 120)
        }
        viewport.addEventListener("resize", onResize)
        return () => viewport.removeEventListener("resize", onResize)
    }, [])

    useEffect(() => {
        document.documentElement.style.setProperty(
            "--sticky-cta-offset",
            visible && !keyboardOpen ? "calc(var(--mobile-sticky-cta-h) + env(safe-area-inset-bottom))" : "0px"
        )
        return () => {
            document.documentElement.style.removeProperty("--sticky-cta-offset")
        }
    }, [visible, keyboardOpen])

    if (!visible || keyboardOpen) return null

    function goToForm() {
        const target = document.getElementById(targetId)
        target?.scrollIntoView({ behavior: "smooth", block: "start" })
        const amount = target?.querySelector<HTMLInputElement>('input[type="number"]')
        amount?.focus()
    }

    return (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-4 pt-2 shadow-[0_-8px_24px_rgba(46,36,28,0.08)] backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
            <div className="mx-auto flex max-w-6xl items-center gap-3">
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-foreground">
                        {eligible ? (remainingAmount > 0 ? formatCurrency(remainingAmount) : "Ținta atinsă") : statusLabel}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                        {eligible ? (remainingAmount > 0 ? "mai sunt necesari" : "poți dona în continuare") : "donațiile nu sunt disponibile"}
                    </p>
                </div>
                {eligible ? (
                    <Button
                        type="button"
                        onClick={goToForm}
                        className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-[var(--vph-clay-hover)]"
                    >
                        {ctaLabel}
                    </Button>
                ) : (
                    <span className="shrink-0 rounded-full bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground">
                        {statusLabel}
                    </span>
                )}
            </div>
        </div>
    )
}
