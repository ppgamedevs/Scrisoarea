"use client"

import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { AdminLoginCard } from "@/components/auth/admin-login-card"

function AdminLoginForm() {
    const searchParams = useSearchParams()
    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-6 md:py-16">
            <AdminLoginCard initialAccessDenied={searchParams.get("error") === "AccessDenied"} />
        </main>
    )
}

export default function AdminLoginPage() {
    return (
        <Suspense
            fallback={
                <main className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
                    <div className="bg-white p-8 rounded-2xl shadow-sm border max-w-md w-full text-slate-500 text-sm">
                        Se încarcă...
                    </div>
                </main>
            }
        >
            <AdminLoginForm />
        </Suspense>
    )
}
