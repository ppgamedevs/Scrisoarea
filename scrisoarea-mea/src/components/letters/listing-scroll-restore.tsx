"use client"

import { useEffect } from "react"
import { usePathname, useSearchParams } from "next/navigation"

const KEY = "visuri:listing-scroll"

export function ListingScrollRestore() {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const token = `${pathname}?${searchParams.toString()}`

    useEffect(() => {
        const saved = sessionStorage.getItem(KEY)
        if (saved) {
            try {
                const parsed = JSON.parse(saved) as { token: string; y: number }
                if (parsed.token === token) {
                    window.scrollTo(0, parsed.y)
                }
            } catch {
                sessionStorage.removeItem(KEY)
            }
        }

        function save() {
            sessionStorage.setItem(KEY, JSON.stringify({ token, y: window.scrollY }))
        }

        function onClick(event: MouseEvent) {
            const link = (event.target as HTMLElement | null)?.closest("a")
            if (!link) return
            const href = link.getAttribute("href") || ""
            if (href.startsWith("/scrisori/") && !href.startsWith("/scrisori/categorie") && !href.startsWith("/scrisori/judet")) {
                save()
            }
        }

        document.addEventListener("click", onClick, true)
        window.addEventListener("pagehide", save)
        return () => {
            document.removeEventListener("click", onClick, true)
            window.removeEventListener("pagehide", save)
        }
    }, [token])

    return null
}
