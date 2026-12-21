"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft } from "lucide-react"

export function HomeReturn() {
    const pathname = usePathname()
    if (!pathname || pathname === "/") return null

    return (
        <nav aria-label="Întoarcere la pagina principală" className="mx-auto hidden max-w-7xl px-4 pt-3 sm:px-8 sm:pt-4 md:block lg:px-12">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input bg-card px-4 text-sm font-semibold text-primary transition-colors hover:bg-secondary motion-reduce:transition-none">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Înapoi acasă
            </Link>
        </nav>
    )
}
