"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export function HeaderShell({ children }: { children: React.ReactNode }) {
    const [hidden, setHidden] = useState(false)
    const lastY = useRef(0)

    useEffect(() => {
        lastY.current = window.scrollY
        let ticking = false

        function onScroll() {
            if (ticking) return
            ticking = true
            window.requestAnimationFrame(() => {
                const y = window.scrollY
                const delta = y - lastY.current
                if (y < 24) setHidden(false)
                else if (delta > 8) setHidden(true)
                else if (delta < -8) setHidden(false)
                lastY.current = y
                ticking = false
            })
        }

        window.addEventListener("scroll", onScroll, { passive: true })
        return () => window.removeEventListener("scroll", onScroll)
    }, [])

    return (
        <header
            className={cn(
                "sticky top-0 z-50 w-full border-b border-slate-200/80 bg-card/95 shadow-sm shadow-slate-200/50 backdrop-blur-md transition-transform duration-200",
                hidden && "max-lg:-translate-y-full max-lg:focus-within:translate-y-0"
            )}
        >
            {children}
        </header>
    )
}
