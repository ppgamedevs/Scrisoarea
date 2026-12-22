"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

export function LetterBackLink() {
    const router = useRouter()

    return (
        <Link
            href="/scrisori"
            className="group inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            onClick={(event) => {
                if (typeof window === "undefined") return
                const referrer = document.referrer
                const cameFromListing = referrer.includes("/scrisori") && !referrer.includes("/scrisori/")
                const savedListing = sessionStorage.getItem("visuri:listing-scroll")
                if (cameFromListing || savedListing) {
                    event.preventDefault()
                    router.back()
                }
            }}
        >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Înapoi la scrisori
        </Link>
    )
}
