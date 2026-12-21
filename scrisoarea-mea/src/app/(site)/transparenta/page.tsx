import { Suspense } from "react"
import prisma from "@/lib/prisma"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { formatCurrency } from "@/lib/utils"
import { getLiveRaised, listPublicTransactions } from "@/lib/live-donations"
import { DonationActivity } from "./donation-activity"
import { TransparencyFund } from "./transparency-fund"
import { pageMetadata } from "@/lib/seo/metadata"

// These database-backed records must not be baked into static public HTML.
export const dynamic = "force-dynamic"

export const metadata = pageMetadata({
    title: "Transparență și activitate financiară",
    description: "Rapoarte, activitate recentă și totalurile Fondului pentru alte dorințe.",
    path: "/transparenta",
})

export default function TransparentaPage() {
    const raised = getLiveRaised()
    const activeCampaigns = prisma.campaign.findMany({ where: { status: "ACTIVE" } })
    const donations = listPublicTransactions(1000)
    return (
        <main className="min-h-screen bg-slate-50 py-6 md:py-12">
            <div className="container mx-auto px-4 max-w-5xl">
                <div className="mb-5 md:mb-12">
                    <h1 className="mb-1 text-2xl font-bold text-slate-900 md:mb-2 md:text-3xl">Transparență Radicală</h1>
                    <p className="text-sm text-slate-500 md:text-base">Rapoarte financiare și activitate în timp real.</p>
                </div>

                <Suspense fallback={<TransparencyPending message="Se încarcă totalurile…" />}>
                    <TransparencyTotals work={raised} />
                </Suspense>

                <Tabs defaultValue="updates" className="space-y-6">
                    <TabsList aria-label="Secțiuni de transparență" className="grid h-auto w-full grid-cols-2 gap-1 border bg-white p-1 sm:flex sm:w-fit">
                        <TabsTrigger value="overview" className="min-h-11 min-w-0 whitespace-normal px-2 text-center">Prezentare generală</TabsTrigger>
                        <TabsTrigger value="campaigns" className="min-h-11 min-w-0 whitespace-normal px-2 text-center">Campanii</TabsTrigger>
                        <TabsTrigger value="updates" className="min-h-11 min-w-0 whitespace-normal px-2 text-center">Activitate recentă</TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview">
                        <Card>
                            <CardHeader><CardTitle>Structură Costuri</CardTitle></CardHeader>
                            <CardContent>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    <strong>100% din donațiile pentru scrisori merg la cadourile copiilor.</strong>
                                    {" "}Sprijinul lunar finanțează separat platforma, verificarea cazurilor și logistica.
                                </p>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="campaigns">
                        <Suspense fallback={<TransparencyPending message="Se încarcă campaniile…" />}>
                            <TransparencyCampaigns work={activeCampaigns} />
                        </Suspense>
                    </TabsContent>

                    <TabsContent value="updates" className="space-y-6">
                        <Suspense fallback={<TransparencyPending message="Se încarcă jurnalul…" />}>
                            <TransparencyJournal work={donations} />
                        </Suspense>
                    </TabsContent>
                </Tabs>
                <Suspense fallback={<TransparencyPending message="Se încarcă fondul…" />}><TransparencyFund /></Suspense>
            </div>
        </main>
    )
}


function TransparencyPending({ message }: { message: string }) {
    return <p role="status" className="my-4 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{message}</p>
}

async function TransparencyTotals({ work }: { work: ReturnType<typeof getLiveRaised> }) {
    const { total: totalRaised, count: countDonations } = await work
    return (
        <div className="mb-5 grid grid-cols-2 gap-3 md:mb-12 md:grid-cols-2 md:gap-6">
            <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500">Total Direcționat</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold">{formatCurrency(totalRaised)}</div></CardContent>
            </Card>
            <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500">Număr Donații</CardTitle></CardHeader>
                <CardContent><div className="text-3xl font-bold">{countDonations}</div></CardContent>
            </Card>
        </div>
    )
}

async function TransparencyCampaigns({ work }: { work: ReturnType<typeof prisma.campaign.findMany> }) {
    const activeCampaigns = await work
    return (
        <Card>
            <CardHeader><CardTitle>Campanii Active</CardTitle></CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nume</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Interval</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {activeCampaigns.map(c => (
                            <TableRow key={c.id}>
                                <TableCell className="font-medium">{c.title}</TableCell>
                                <TableCell><Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Activ</Badge></TableCell>
                                <TableCell className="text-right text-sm text-slate-500">
                                    {new Date(c.startsAt).toLocaleDateString()} - {c.endsAt ? new Date(c.endsAt).toLocaleDateString() : 'Nedeterminat'}
                                </TableCell>
                            </TableRow>
                        ))}
                        {activeCampaigns.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-slate-500">Nicio campanie activă momentan.</TableCell></TableRow>}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    )
}

async function TransparencyJournal({ work }: { work: ReturnType<typeof listPublicTransactions> }) {
    const donations = await work
    return (
        <Card>
            <CardHeader><CardTitle>Jurnal de Operațiuni</CardTitle></CardHeader>
            <CardContent>
                <DonationActivity
                    rows={donations.map((donation) => ({
                        id: donation.id,
                        donor: donation.donor,
                        date: donation.paidAt.toLocaleDateString("ro-RO", {
                            timeZone: "Europe/Bucharest",
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                        }),
                        amount: formatCurrency(donation.amount),
                    }))}
                />
            </CardContent>
        </Card>
    )
}
