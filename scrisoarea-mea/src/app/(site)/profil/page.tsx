import prisma from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getDonorDashboardData } from "@/lib/donor-data"
import { formatCurrency } from "@/lib/utils"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Calendar, Receipt, Heart, Trophy, ArrowRight, Gift, LogOut, ChevronDown } from "lucide-react"
import { logout } from "@/app/actions/auth-actions"
import { publicFulfillmentLabel } from "@/lib/ngo-fulfillment"

import { Suspense } from "react"
import { MonthlyDonationManagement } from "@/components/monthly-donation-management"

export default async function DonorProfilePage({
    searchParams,
}: {
    searchParams: Promise<{ donatie?: string | string[] }>
}) {
    const session = await getSession()
    if (!session || (session.role !== "DONOR" && session.role !== "SPONSOR")) {
        redirect("/login")
    }
    if (!session.emailVerified) redirect("/verify-email")

    const { donatie } = await searchParams
    const [data, volunteer] = await Promise.all([getDonorDashboardData(session.id),prisma.volunteer.findUnique({where:{email:session.email.toLowerCase()},select:{status:true,userId:true}})])
    if (!data) return <div>Incarcare...</div>

    const { stats, recentDonations, donationGallery, fulfilledGallery } = data
    const firstName = session.email.split('@')[0] // Fallback if name is missing

    return (
        <main className="min-h-screen bg-neutral-50 pb-20">
            {/* Hero Header */}
            <div className="mt-6 bg-gradient-to-r from-blue-600 to-indigo-700 px-4 pb-6 pt-5 text-white md:mt-8 md:pb-24 md:pt-12">
                <div className="max-w-5xl mx-auto flex justify-between items-start md:items-center">
                    <div>
                        <h1 className="mb-1 text-2xl font-bold md:mb-2 md:text-3xl">Salut, {data.user.firstName || firstName}! 👋</h1>
                        <p className="max-w-lg text-sm opacity-90 md:text-lg">
                            Mulțumim că faci parte din comunitatea noastră de bine! Fiecare donație ajunge 100% la copii.
                        </p>
                    </div>

                    <div className="flex flex-col md:flex-row items-end md:items-center gap-4">
                        <div className="hidden md:block bg-white/10 p-4 rounded-xl border border-white/20 backdrop-blur-sm text-center min-w-[140px]">
                            <div className="text-xs uppercase tracking-widest opacity-70 mb-1">Nivel Curent</div>
                            <div className="font-bold text-xl flex items-center justify-center gap-2">
                                <Trophy className="w-5 h-5 text-yellow-300" />
                                {stats.badge}
                            </div>
                        </div>

                        <form action={logout}>
                            <Button variant="ghost" className="text-white hover:bg-white/10 gap-2">
                                <LogOut className="w-4 h-4" /> Deconectare
                            </Button>
                        </form>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-5xl space-y-5 px-4 -mt-4 md:-mt-16 md:space-y-12">
                {volunteer && <Card className="shadow-sm"><CardContent className="p-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-lg">Spațiul tău de voluntariat</h2><p className="text-sm text-slate-600">Contract, instituții, scrisori și pontaje.</p></div><Button asChild><Link href={volunteer.status==="INVITED"?"/voluntariat/inregistrare":"/voluntariat"}>{volunteer.status==="INVITED"?"Finalizează înregistrarea":"Deschide portalul"}</Link></Button></CardContent></Card>}
                <Suspense fallback={<p id="donatie-lunara" className="text-sm text-neutral-600">Se încarcă donația lunară…</p>}>
                    <MonthlyDonationManagement profile={session} result={typeof donatie === "string" ? donatie : undefined} />
                </Suspense>

                {/* Recent History Table */}
                {stats.donationCount > 0 && (
                    <section>
                        <h2 className="text-xl font-bold text-neutral-900 mb-6">Istoric Donații Recente</h2>
                        <div className="bg-white border rounded-xl overflow-hidden shadow-sm overflow-x-auto">
                            <table className="w-full text-left text-sm min-w-[600px]">
                                <thead className="bg-neutral-50 text-neutral-600 font-medium border-b text-xs uppercase tracking-wider">
                                    <tr>
                                        <th className="px-6 py-4">Data</th>
                                        <th className="px-6 py-4">Copil</th>
                                        <th className="px-6 py-4">Sumă</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-right">Acțiune</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                    {recentDonations.map((donation: { id: string, date: Date, childName: string, amount: number, status: string, letterSlug: string }) => (
                                        <tr key={donation.id} className="hover:bg-neutral-50/50 transition-colors">
                                            <td className="px-6 py-4 text-neutral-600 font-medium">
                                                {new Date(donation.date).toLocaleDateString('ro-RO')}
                                            </td>
                                            <td className="px-6 py-4 font-semibold text-neutral-900">{donation.childName}</td>
                                            <td className="px-6 py-4 font-bold text-neutral-900">{formatCurrency(donation.amount)}</td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                                    Succes
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Link href={`/scrisori/${donation.letterSlug}`} className="text-blue-600 hover:text-blue-800 hover:underline text-xs font-semibold uppercase tracking-wide">
                                                    Vezi Scrisoare
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                <section>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-4">
                        <div>
                            <h2 className="text-xl font-bold text-neutral-900">Donații pe site</h2>
                            <p className="text-neutral-500 text-sm mt-1">Sumele donate cu bani pentru scrisori.</p>
                        </div>
                    </div>

                    {donationGallery.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-center md:p-8">
                            <h3 className="text-lg font-bold text-neutral-900">Încă nu ai donat bani pe site</h3>
                            <p className="text-neutral-500 max-w-md mx-auto mt-2">
                                Donațiile financiare apar aici, separat de dorințele îndeplinite prin cadou.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                            {donationGallery.map((child) => (
                                <details key={`donation-${child.slug}`} className="group">
                                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                                        <span className="min-w-0 flex-1">
                                            <span className="block font-semibold text-neutral-900">{child.childName}</span>
                                            <span className="mt-0.5 block text-sm text-neutral-600">
                                                Ai donat <span className="font-semibold text-blue-600">{formatCurrency(child.totalGivenToThisChild)}</span>
                                            </span>
                                        </span>
                                        <ChevronDown className="size-4 shrink-0 text-neutral-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                                    </summary>
                                    <div className="grid gap-4 border-t border-neutral-100 px-4 py-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                                        <div className="relative aspect-video overflow-hidden rounded-lg bg-neutral-100 sm:aspect-[4/3]">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={child.imageUrl}
                                                alt={child.childName}
                                                className="h-full w-full object-cover"
                                            />
                                            <span className="absolute top-2 right-2 rounded bg-white/90 px-2 py-1 text-xs font-bold shadow-sm backdrop-blur">
                                                {child.age} ani
                                            </span>
                                        </div>
                                        <div className="flex flex-col items-start gap-3">
                                            {publicFulfillmentLabel(child) ? (
                                                <span className="inline-flex items-center gap-1 rounded border border-emerald-100 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                                                    <Gift className="size-3.5" /> {publicFulfillmentLabel(child)}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 rounded border border-blue-100 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                                                    <Heart className="size-3.5" /> Susținut parțial
                                                </span>
                                            )}
                                            <Link href={`/scrisori/${child.slug}`} className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                                                Vezi scrisoarea
                                            </Link>
                                        </div>
                                    </div>
                                </details>
                            ))}
                        </div>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-6">
                        <Card className="shadow-lg border-none">
                            <CardContent className="flex items-center justify-between p-4 md:p-6">
                                <div>
                                    <p className="text-sm text-neutral-500 font-medium">Total donat pe site</p>
                                    <h3 className="text-2xl font-bold mt-1 text-neutral-900">{formatCurrency(stats.totalDonated)}</h3>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                    <Receipt className="w-6 h-6" />
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="shadow-lg border-none">
                            <CardContent className="flex items-center justify-between p-4 md:p-6">
                                <div>
                                    <p className="text-sm text-neutral-500 font-medium">Copii susținuți prin donație</p>
                                    <h3 className="text-2xl font-bold mt-1 text-neutral-900">{stats.uniqueChildrenSupported}</h3>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                                    <Heart className="w-6 h-6" />
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="shadow-lg border-none">
                            <CardContent className="flex items-center justify-between p-4 md:p-6">
                                <div>
                                    <p className="text-sm text-neutral-500 font-medium">Donații financiare</p>
                                    <h3 className="text-2xl font-bold mt-1 text-neutral-900">{stats.donationCount}</h3>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                                    <Calendar className="w-6 h-6" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </section>

                <section>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-4">
                        <div>
                            <h2 className="text-xl font-bold text-neutral-900">Dorințe îndeplinite</h2>
                            <p className="text-neutral-500 text-sm mt-1">Scrisori pentru care ai trimis cadoul.</p>
                        </div>
                        {fulfilledGallery.length > 0 && (
                            <Link href="/scrisori">
                                <Button variant="outline" size="sm" className="gap-2">
                                    Caută o nouă cauză <ArrowRight className="w-4 h-4" />
                                </Button>
                            </Link>
                        )}
                    </div>

                    {fulfilledGallery.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-center md:p-8">
                            <h3 className="text-lg font-bold text-neutral-900">Încă nu ai îndeplinit nicio dorință</h3>
                            <p className="text-neutral-500 max-w-md mx-auto mt-2 mb-6">
                                Când trimiți cadoul unei scrisori, îndeplinirea apare aici, separat de donațiile cu bani.
                            </p>
                            <Link href="/scrisori">
                                <Button className="bg-blue-600 hover:bg-blue-700 px-8">Descoperă Scrisori</Button>
                            </Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                            {fulfilledGallery.map((child) => (
                                <details key={`wish-${child.slug}`} className="group">
                                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                                        <span className="min-w-0 flex-1">
                                            <span className="block font-semibold text-neutral-900">{child.childName}</span>
                                            <span className="mt-0.5 block text-sm text-neutral-600">
                                                Ai îndeplinit dorința · valoarea scrisorii <span className="font-semibold text-blue-600">{formatCurrency(child.letterValue)}</span>
                                            </span>
                                        </span>
                                        <ChevronDown className="size-4 shrink-0 text-neutral-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                                    </summary>
                                    <div className="grid gap-4 border-t border-neutral-100 px-4 py-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                                        <div className="relative aspect-video overflow-hidden rounded-lg bg-neutral-100 sm:aspect-[4/3]">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={child.imageUrl}
                                                alt={child.childName}
                                                className="h-full w-full object-cover"
                                            />
                                            <span className="absolute top-2 right-2 rounded bg-white/90 px-2 py-1 text-xs font-bold shadow-sm backdrop-blur">
                                                {child.age} ani
                                            </span>
                                        </div>
                                        <div className="flex flex-col items-start gap-3">
                                            <span className="inline-flex items-center gap-1 rounded border border-emerald-100 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                                                <Gift className="size-3.5" /> Dorință îndeplinită
                                            </span>
                                            <Link href={`/scrisori/${child.slug}`} className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                                                Vezi scrisoarea
                                            </Link>
                                            {child.proofApproved ? (
                                                <Link href={`/impact/${child.letterId}`} className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                                                    Vezi dovada
                                                </Link>
                                            ) : null}
                                        </div>
                                    </div>
                                </details>
                            ))}
                        </div>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-6">
                        <Card className="shadow-lg border-none">
                            <CardContent className="flex items-center justify-between p-4 md:p-6">
                                <div>
                                    <p className="text-sm text-neutral-500 font-medium">Dorințe îndeplinite</p>
                                    <h3 className="text-2xl font-bold mt-1 text-neutral-900">{stats.fulfilledWishCount}</h3>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
                                    <Gift className="w-6 h-6" />
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="shadow-lg border-none">
                            <CardContent className="flex items-center justify-between p-4 md:p-6">
                                <div>
                                    <p className="text-sm text-neutral-500 font-medium">Valoare dorințe îndeplinite</p>
                                    <h3 className="text-2xl font-bold mt-1 text-neutral-900">{formatCurrency(stats.fulfilledWishValue)}</h3>
                                </div>
                                <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center text-teal-700">
                                    <Trophy className="w-6 h-6" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </section>
            </div>
        </main>
    )
}
