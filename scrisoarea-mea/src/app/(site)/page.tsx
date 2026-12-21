import { Suspense } from "react"
import { getVerifiedImpactCount } from "@/lib/impact"
import { prisma } from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { formatReportedDonationAmount } from "@/lib/utils"
import { ArrowDownRight, ArrowRight, Camera, Check, ChevronDown, Heart, ShieldCheck } from "lucide-react"
import { LetterCollage } from "@/components/landing/letter-collage"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { MonthlySupportCard } from "@/components/monthly-support"
import { JsonLd } from "@/components/seo/json-ld"
import { generateFaqSchema, generateHowToSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"
import { LetterModeration, publicWishlistWhere } from "@/lib/letter-moderation"
import { pendingReservationInclude } from "@/lib/letters"
import { getLiveRaised } from "@/lib/live-donations"

export const metadata = pageMetadata({
    title: "Donează pentru copii din România — scrisori verificate",
    description:
        "Visuri pe hârtie publică scrisori verificate ale copiilor. Donezi o dorință concretă, fără comision, cu dovadă foto sau video. Domeniu: visuripehartie.ro.",
    path: "/",
    keywords: ["donație copii", "scrisori Moș Crăciun", "ONG transparent", "formular 230"],
})

async function getStats() {
    const [activeLetters, fulfilledLetters, raised] = await Promise.all([
        prisma.scrisoare.count({
            where: { moderationStatus: LetterModeration.APPROVED, status: "ACTIV", institution: { disabledAt: null } },
        }),
        getVerifiedImpactCount(),
        getLiveRaised(),
    ])
    return {
        active: activeLetters,
        fulfilled: fulfilledLetters,
        raised: raised.gifts.grossRon,
    }
}

async function getFeaturedLetters() {
    return prisma.scrisoare.findMany({
        where: { ...publicWishlistWhere, status: 'ACTIV' },
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude() }
    })
}

const HOME_FAQ = [
    { q: "Ajunge cadoul la copil?", a: "Instituția parteneră confirmă livrarea cu o fotografie sau un video care protejează identitatea copilului. După verificare, dovada apare în pagina Impact." },
    { q: "Sunt datele copiilor în siguranță?", a: "Publicăm doar informațiile necesare despre dorință. Nu publicăm numele complet sau adresa copilului." },
    { q: "Pot cumpăra eu cadoul?", a: "Da, atunci când scrisoarea are opțiunea de rezervare. După ce o rezervi, primești instrucțiunile de livrare, fără a intra în contact direct cu copilul." },
    { q: "Ce este un Matching?", a: "În anumite campanii, un sponsor poate dubla contribuția ta, în limita bugetului anunțat. De exemplu, la 50 de lei donați, sponsorul poate adăuga încă 50 de lei." },
    { q: "Pot ajuta lunar?", a: "Da. Contribuția lunară finanțează funcționarea asociației, nu cadoul unei scrisori. Este opțională și o poți opri oricând." },
    { q: "Ce fac dacă am o întrebare?", a: "Ne poți scrie prin formularul de contact.", href: "/contact" },
]

const trust = [
    { label: "Copii verificați", icon: ShieldCheck },
    { label: "100% impact", icon: Heart },
    { label: "Dovadă foto la livrare", icon: Camera },
]

export default function HomePage() {
    const stats = getStats()
    const letters = getFeaturedLetters()

    return (
        <main className="bg-background">
            <JsonLd data={[generateFaqSchema(HOME_FAQ), generateHowToSchema()]} />
            <section aria-labelledby="home-hero" className="border-b border-border">
                <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-5 pb-9 pt-11 sm:px-8 sm:py-14 lg:grid-cols-[1.03fr_1fr] lg:gap-10 lg:px-12 lg:py-[4.75rem]">
                    <div className="min-w-0">
                        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--vph-line)] bg-card px-3 py-1 text-[.7rem] font-bold uppercase tracking-[.13em] text-primary">
                            <Check aria-hidden="true" className="size-3.5" />
                            100% transparent
                        </span>
                        <h1 id="home-hero" className="text-[clamp(2.6rem,6.2vw,5.25rem)] font-bold leading-[1.03] tracking-[-.055em] text-foreground">
                            Fii motivul <span className="vph-handwritten-accent block">zâmbetului lor.</span>
                        </h1>
                        <p className="mt-5 max-w-[31rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
                            Alege o scrisoare verificată și ajută un copil să primească darul pe care și l-a dorit. 100% din donația pentru scrisoare merge către cadou.
                        </p>
                        <ul aria-label="Cum verificăm donațiile" className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
                            {trust.map(({ label, icon: Icon }) => (
                                <li key={label} className="inline-flex items-center gap-1.5">
                                    <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--vph-pine)]" />
                                    {label}
                                </li>
                            ))}
                        </ul>
                        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
                            <Button asChild size="lg" className="min-h-12 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-[var(--vph-clay-hover)]">
                                <Link href="/scrisori">Găsește o dorință <ArrowRight aria-hidden="true" className="size-4" /></Link>
                            </Button>
                            <Link href="/cum-functioneaza" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-[var(--vph-line)] underline-offset-4 hover:decoration-primary">
                                Cum funcționează? <ArrowDownRight aria-hidden="true" className="size-4 text-primary" />
                            </Link>
                        </div>
                    </div>
                    <LetterCollage />
                </div>
            </section>
            <Suspense fallback={<HomeMetricsPending />}>
                <HomeMetrics work={stats} />
            </Suspense>
            <section aria-labelledby="home-letters" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
                <div className="mb-7 flex flex-wrap items-end justify-between gap-5 sm:mb-10">
                    <div>
                        <p className="mb-2 text-[.68rem] font-bold uppercase tracking-[.16em] text-primary">Dorințe care așteaptă</p>
                        <h2 id="home-letters" className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">Povești Noi</h2>
                        <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">Fiecare scrisoare spune ce își dorește un copil. Alege darul la care vrei să contribui.</p>
                    </div>
                    <Link href="/scrisori" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline underline-offset-4">
                        Vezi toate dorințele <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                </div>
                <Suspense fallback={<p role="status" className="rounded-2xl border border-border bg-card p-5 text-muted-foreground">Se încarcă scrisorile verificate…</p>}>
                    <HomeFeaturedLetters work={letters} />
                </Suspense>
            </section>
            <Suspense fallback={null}><HomeMonthlySupport /></Suspense>
            <section aria-labelledby="home-faq" className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
                <div className="mb-7 sm:mb-9">
                    <p className="mb-2 text-[.68rem] font-bold uppercase tracking-[.16em] text-primary">Bine de știut</p>
                    <h2 id="home-faq" className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Întrebări frecvente</h2>
                </div>
                <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-[var(--vph-line)]">
                    {HOME_FAQ.map(({ q, a, href }, index) => (
                        <details name="home-faq-accordion" key={q} open={index === 0} className="group">
                            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 text-sm font-semibold text-foreground marker:content-none hover:bg-secondary/45 focus-visible:outline-offset-[-3px] [&::-webkit-details-marker]:hidden sm:px-6 sm:text-base">
                                {q}
                                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                            </summary>
                            <p className="px-4 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6 sm:text-base">
                                {a}{href ? <> <Link href={href} className="font-semibold text-primary underline underline-offset-4">Mergi la Contact</Link>.</> : null}
                            </p>
                        </details>
                    ))}
                </div>
            </section>
        </main>
    )
}


function HomeMetricsPending() {
    return (
        <div role="status" aria-busy="true" className="flex min-h-[4.5rem] items-center justify-center border-b border-border bg-[var(--vph-sand)] px-4 py-4 text-sm text-muted-foreground sm:min-h-28">
            Se încarcă cifrele de impact…
        </div>
    )
}

async function HomeMetrics({ work }: { work: ReturnType<typeof getStats> }) {
    const stats = await work
    const metrics = [
        { label: "Dorințe așteaptă", value: stats.active },
        { label: "Visuri împlinite cu dovadă", value: stats.fulfilled },
        { label: "Donații pentru cadouri", value: formatReportedDonationAmount(stats.raised).replace(/\s+/g, " ") },
    ]

    return (
        <section aria-label="Impact în cifre" className="border-b border-border bg-[var(--vph-sand)]">
            <dl className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-[var(--vph-line)] px-2 py-4 text-center sm:px-8 sm:py-8">
                {metrics.map(({ label, value }) => (
                    <div key={label} className="flex min-w-0 flex-col-reverse items-center justify-end gap-1 px-2 sm:gap-2">
                        <dt className="max-w-[13rem] text-[0.69rem] font-medium leading-tight text-muted-foreground sm:text-sm">{label}</dt>
                        <dd className="text-[clamp(.95rem,4vw,2.1rem)] font-bold leading-tight tracking-tight tabular-nums text-foreground">{value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}

async function HomeFeaturedLetters({ work }: { work: ReturnType<typeof getFeaturedLetters> }) {
    const letters = await work
    return (
        <>
            {letters.length ? (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                    {letters.map(letter => <ScrisoareCard key={letter.id} letter={letter} />)}
                </div>
            ) : (
                <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">Momentan nu sunt dorințe noi. Revino pentru următoarele scrisori verificate.</p>
            )}
        </>
    )
}

async function HomeMonthlySupport() {
    const session = await getSession()
    if (session?.role === "PARTNER") return null
    return (
        <section aria-label="Sprijin lunar pentru asociație" className="border-y border-border bg-[var(--vph-sand)] px-5 py-12 sm:px-8 sm:py-16">
            <div className="mx-auto max-w-4xl"><MonthlySupportCard initialAmount={25} /></div>
        </section>
    )
}
