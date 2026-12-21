"use client"

import { PartnerLoginForm } from "@/components/partner/partner-login-form"

export default function PartnerLoginPage() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-[var(--pastel-sage)]/30 px-4 py-6 md:py-16">
            <PartnerLoginForm />
        </main>
    )
}
