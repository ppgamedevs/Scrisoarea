import Link from "next/link"
import { MonthlySupportCard } from "@/components/monthly-support"
import { parseMonthlyAmountBani } from "@/lib/monthly-amounts"

import { monthlyPortalLoginUrl } from "@/lib/monthly-management"

export const metadata = {
    title: "Donație lunară",
    description: "Donație lunară pentru funcționarea Visuri pe hârtie, separată de cadourile copiilor.",
}

export default async function DonatieLunaraPage({
    searchParams,
}: {
    searchParams: Promise<{ suma?: string | string[] }>
}) {
    const { suma } = await searchParams
    const bani = typeof suma === "string" ? parseMonthlyAmountBani(suma) : null
    const initialAmount = (bani ?? 2500) / 100

    const portalUrl = monthlyPortalLoginUrl()

    return (
        <main className="min-h-screen bg-[var(--pastel-cream)] px-4 py-6 md:py-20">
            <div className="container mx-auto max-w-4xl">
                <MonthlySupportCard initialAmount={initialAmount} />
                <p className="mt-6 text-center text-sm text-neutral-700">
                    Vrei să oprești o donație lunară?{" "}
                    <Link className="underline" href="/profil#donatie-lunara">Mergi la donația din cont</Link>.
                    {portalUrl && <> Ai donat fără cont?{" "}
                        <a className="underline" href={portalUrl}>Folosește adresa de la plată în portalul pentru donatori</a>.
                    </>}
                </p>
            </div>
        </main>
    )
}
