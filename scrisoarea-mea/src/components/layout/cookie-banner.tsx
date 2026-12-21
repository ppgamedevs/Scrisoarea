"use client"

import { Button } from "@/components/ui/button"
import { ShieldCheck } from "lucide-react"
import { useSyncExternalStore } from "react"
import { LegalLink } from "@/components/legal/legal-dialog"

const CONSENT_KEY = "cookie_consent"
const CONSENT_EVENT = "visuri:cookie-consent"
let fallbackConsent = false

function subscribeConsent(notify: () => void) {
    window.addEventListener(CONSENT_EVENT, notify)
    window.addEventListener("storage", notify)
    return () => {
        window.removeEventListener(CONSENT_EVENT, notify)
        window.removeEventListener("storage", notify)
    }
}

function showBanner() {
    try {
        return !localStorage.getItem(CONSENT_KEY)
    } catch {
        return !fallbackConsent
    }
}

function saveConsent(value: "all" | "minimal") {
    try {
        localStorage.setItem(CONSENT_KEY, value)
    } catch {
        fallbackConsent = true
    }
    window.dispatchEvent(new Event(CONSENT_EVENT))
}

export function CookieBanner() {
    const visible = useSyncExternalStore(subscribeConsent, showBanner, () => false)

    if (!visible) return null

    return (
        <aside aria-labelledby="cookie-banner-title" className="fixed inset-x-0 bottom-0 z-[60] max-h-[55dvh] w-full overflow-y-auto border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(47,32,25,0.10)] md:px-8 md:pt-4 md:pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-7xl min-w-0 flex-col items-stretch justify-between gap-3 md:flex-row md:items-center md:gap-8">
                <div className="min-w-0 text-sm leading-relaxed text-muted-foreground md:max-w-3xl">
                    <p id="cookie-banner-title" className="mb-1 flex items-center gap-2 font-semibold text-foreground"><ShieldCheck aria-hidden="true" className="size-4 text-primary" /> Politica de cookie-uri</p>
                    <p>
                        Folosim cookie-uri pentru a analiza traficul și a îmbunătăți experiența utilizatorilor.
                        Poți alege să accepți toate cookie-urile sau doar pe cele strict necesare funcționării site-ului.
                        Mai multe detalii în <LegalLink doc="cookies" className="font-semibold text-primary underline underline-offset-2">Politica de Cookies</LegalLink>.
                    </p>
                </div>
                <div className="grid w-full min-w-0 grid-cols-2 gap-2 md:flex md:w-auto md:shrink-0 md:gap-3">
                    <Button variant="outline" size="sm" onClick={() => saveConsent("minimal")} className="min-h-11 min-w-0 whitespace-normal rounded-full border-input bg-card px-3 text-foreground hover:bg-secondary hover:text-foreground md:px-4">
                        Doar Necesare
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => saveConsent("all")} className="min-h-11 min-w-0 whitespace-normal rounded-full border-input bg-card px-3 text-foreground hover:bg-secondary hover:text-foreground md:px-4">
                        Acceptă Tot
                    </Button>
                </div>
            </div>
        </aside>
    )
}
