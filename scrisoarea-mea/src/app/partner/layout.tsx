import { headers } from "next/headers"
import { getSession } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"
import { PartnerLogoutButton } from "@/components/partner/partner-logout-button"

export default async function PartnerLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const headersList = await headers()
    const pathname = headersList.get("x-pathname") || ""

    if (
        pathname === "/partner/login" ||
        pathname === "/partner/register" ||
        pathname === "/partner/pending-approval"
    ) {
        return <>{children}</>
    }

    const session = await getSession()
    if (!session) redirect("/partner/login")
    if (session.role !== "PARTNER") redirect("/")
    if (!session.emailVerified) redirect("/verify-email?portal=partner")

    if (session.institutionId) {
        const institution = await prisma.institution.findUnique({
            where: { id: session.institutionId },
            select: { verified: true, disabledAt: true },
        })
        if (!institution?.verified || institution.disabledAt) redirect("/partner/pending-approval")
    } else {
        redirect("/partner/pending-approval")
    }

    return (
        <div className="min-h-screen bg-slate-50">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3 md:px-6 md:py-4">
                <div className="flex min-w-0 items-center gap-2 font-bold text-slate-800">
                    <span>Portal Instituții</span>
                    <span className="truncate text-sm font-normal text-slate-500">| {session.email}</span>
                </div>
                <nav className="flex gap-3 md:gap-4">
                    <Link href="/partner" className="text-sm hover:underline">
                        Scrisorile Tale
                    </Link>
                    <Link href="/partner/scrisori/new" className="text-sm hover:underline">
                        Adaugă Scrisoare
                    </Link>
                </nav>
                <PartnerLogoutButton variant="ghost" size="sm" />
            </header>
            <main className="mx-auto max-w-7xl p-4 md:p-6">{children}</main>
        </div>
    )
}
