import { Suspense } from "react"
import { getVerifiedImpactCount } from "@/lib/impact"
import { hasVerifiedPublicImpactProof } from "@/lib/impact-display"
import { prisma } from "@/lib/prisma"
import { getSession } from "@/lib/auth"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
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
import { CASE_DELIVERY_PROOF_DESCRIPTION, CASE_VERIFICATION_ANSWER } from "@/lib/public-case-verification"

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
        raised: raised.total,
    }
}

async function getFeaturedLetters() {
    return prisma.scrisoare.findMany({
        where: { ...publicWishlistWhere, status: 'ACTIV', moderationStatus: LetterModeration.APPROVED, externallyFulfilledAt: null },
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude() }
    })
}

async function getAwaitingProofLetters() {
    const letters = await prisma.scrisoare.findMany({
        where: {
            institution: { disabledAt: null },
            moderationStatus: { in: [LetterModeration.APPROVED, LetterModeration.FULFILLED, LetterModeration.EXTERNALLY_FULFILLED] },
            OR: [
                { status: { in: ["FINANTAT", "IN_ACHIZITIE", "EXPEDIATA", "LIVRAT", "INCHIS", "EXTERN_FULFILLED"] } },
                { moderationStatus: { in: [LetterModeration.FULFILLED, LetterModeration.EXTERNALLY_FULFILLED] } },
            ],
        },
        orderBy: { updatedAt: "desc" },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude(), proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } } },
    })
    return letters.filter(letter => !hasVerifiedPublicImpactProof(letter))
}

const HOME_FAQ = [
    { q: "Ajunge cadoul la copil?", a: CASE_DELIVERY_PROOF_DESCRIPTION },
    { q: "Cum sunt verificate cazurile?", a: CASE_VERIFICATION_ANSWER },
    { q: "Sunt datele copiilor în siguranță?", a: "Publicăm doar informațiile necesare despre dorință. Nu publicăm numele complet sau adresa copilului." },
    { q: "Pot cumpăra eu cadoul?", a: "Da, atunci când scrisoarea are opțiunea de rezervare. După ce o rezervi, primești instrucțiunile de livrare, fără a intra în contact direct cu copilul." },
    { q: "Ce este un Matching?", a: "În anumite campanii, un sponsor poate dubla contribuția ta, în limita bugetului anunțat. De exemplu, la 50 de lei donați, sponsorul poate adăuga încă 50 de lei." },
    { q: "Ce se întâmplă cu surplusul?", a: "Cadoul solicitat are prioritate. După achiziție și dovada verificată a livrării, surplusul neutilizat ajută alte dorințe prin fond, numai cu acordul donatorului." },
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
    const awaitingProof = getAwaitingProofLetters()

    return (
        <main className="flex flex-col bg-background">
            <JsonLd data={[generateFaqSchema(HOME_FAQ), generateHowToSchema()]} />
            <section aria-labelledby="home-hero" className="order-1 border-b border-border">
                <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-4 px-4 pb-3 pt-3 sm:gap-8 sm:px-8 sm:py-14 lg:grid-cols-[1.03fr_1fr] lg:gap-10 lg:px-12 lg:py-[4.75rem]">
                    <div className="min-w-0">
                        <span className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--vph-line)] bg-card px-3 py-1 text-[.7rem] font-bold uppercase tracking-[.13em] text-primary sm:mb-5">
                            <Check aria-hidden="true" className="size-3.5" />
                            100% transparent
                        </span>
                        <h1 id="home-hero" className="text-[1.75rem] font-bold leading-[1.08] tracking-[-.04em] text-foreground sm:text-[clamp(2.6rem,6.2vw,5.25rem)] sm:leading-[1.03] sm:tracking-[-.055em]">
                            Fii motivul <span className="vph-handwritten-accent block">zâmbetului lor.</span>
                        </h1>
                        <p className="mt-2 max-w-[31rem] text-sm leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg">
                            Alege o scrisoare verificată și ajută un copil să primească darul pe care și l-a dorit. 100% din donațiile pentru scrisori merg către cadourile copiilor.
                        </p>
                        <ul aria-label="Cum verificăm donațiile" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground sm:mt-5 sm:gap-x-4 sm:text-sm">
                            {trust.map(({ label, icon: Icon }) => (
                                <li key={label} className="inline-flex items-center gap-1.5">
                                    <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--vph-pine)]" />
                                    {label}
                                </li>
                            ))}
                        </ul>
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 sm:mt-7 sm:gap-x-5">
                            <Button asChild size="lg" className="min-h-12 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-[var(--vph-clay-hover)] sm:px-6">
                                <Link href="/scrisori">Găsește o dorință <ArrowRight aria-hidden="true" className="size-4" /></Link>
                            </Button>
                            <Link href="/cum-functioneaza" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground underline decoration-[var(--vph-line)] underline-offset-4 hover:decoration-primary">
                                Cum funcționează? <ArrowDownRight aria-hidden="true" className="size-4 text-primary" />
                            </Link>
                        </div>
                    </div>
                    <div className="hidden lg:block">
                        <LetterCollage />
                    </div>
                </div>
            </section>
            <div className="order-3 md:order-2">
            <Suspense fallback={<HomeMetricsPending />}>
                <HomeMetrics work={stats} />
            </Suspense>
            </div>
            <section aria-labelledby="home-letters" className="order-2 mx-auto w-full max-w-7xl px-4 py-3 sm:px-8 sm:py-14 md:order-3 lg:px-12 lg:py-20">
                <div className="mb-3 flex items-end justify-between gap-3 sm:mb-10 sm:gap-5">
                    <div className="min-w-0">
                        <p className="mb-1 hidden text-[.68rem] font-bold uppercase tracking-[.16em] text-primary sm:mb-2 sm:block">Dorințe care așteaptă</p>
                        <h2 id="home-letters" className="text-xl font-bold tracking-tight text-foreground sm:text-5xl">Povești Noi</h2>
                        <p className="mt-1 hidden max-w-lg text-sm leading-relaxed text-muted-foreground sm:mt-3 sm:block sm:text-base">Fiecare scrisoare spune ce își dorește un copil. Alege darul la care vrei să contribui.</p>
                    </div>
                    <Link href="/scrisori" className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold text-primary hover:underline underline-offset-4 sm:text-base">
                        <span className="sm:hidden">Vezi toate</span>
                        <span className="hidden sm:inline">Vezi toate dorințele</span>
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                </div>
                <Suspense fallback={<p role="status" className="rounded-2xl border border-border bg-card p-5 text-muted-foreground">Se încarcă scrisorile verificate…</p>}>
                    <HomeFeaturedLetters work={letters} />
                </Suspense>
                <Suspense fallback={null}><HomeAwaitingProof work={awaitingProof} /></Suspense>
                <div className="mt-4 flex justify-center sm:mt-8">
                    <Link href="/impact" className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-full border border-primary px-5 py-2.5 text-center text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-base">
                        Vezi dorințele împlinite <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                    </Link>
                </div>
                <aside aria-labelledby="home-partner-invitation" className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:mt-8 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
                    <div className="min-w-0">
                        <h3 id="home-partner-invitation" className="text-base font-semibold text-foreground sm:text-lg">Reprezinți o casă de copii sau o organizație?</h3>
                        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">Ajută-ne să aducem în atenția donatorilor dorințele copiilor pe care îi sprijini. Îți oferim suport pentru publicarea scrisorilor.</p>
                    </div>
                    <Link href="/partner/register" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:shrink-0">
                        Înregistrează instituția <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                    </Link>
                </aside>
            </section>
            <div className="order-4">
            <Suspense fallback={null}><HomeMonthlySupport /></Suspense>
            </div>
            <section aria-labelledby="home-faq" className="order-5 mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-20">
                <div className="mb-4 sm:mb-9">
                    <p className="mb-1 text-[.68rem] font-bold uppercase tracking-[.16em] text-primary sm:mb-2">Bine de știut</p>
                    <h2 id="home-faq" className="text-xl font-bold tracking-tight text-foreground sm:text-4xl">Întrebări frecvente</h2>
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
        { label: "Dorințe așteaptă", value: stats.active, href: "/scrisori", hint: "Vezi scrisorile" },
        { label: "Visuri împlinite cu dovadă", value: stats.fulfilled, href: "/impact", hint: "Vezi visurile împlinite" },
        { label: "Donați cu drag", value: formatCurrency(stats.raised).replace(/\s+/g, " "), href: "/transparenta", hint: "Vezi transparența" },
    ]

    return (
        <section aria-label="Impact în cifre" className="border-b border-border bg-[var(--vph-sand)]">
            <dl className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-[var(--vph-line)] px-1 py-1.5 text-center sm:px-8 sm:py-6">
                {metrics.map(({ label, value, href, hint }) => (
                    <div key={label} className="flex min-w-0">
                        <Link
                            href={href}
                            aria-label={`${value} ${label}. ${hint}`}
                            className="group flex h-full min-h-11 w-full min-w-0 flex-col-reverse items-center justify-center gap-1 rounded-xl px-1.5 py-2 transition-colors hover:bg-[var(--vph-paper)]/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:min-h-[5.5rem] sm:gap-2 sm:px-3 sm:py-3"
                        >
                            <dt className="max-w-[13rem] text-[0.69rem] font-medium leading-tight text-muted-foreground underline decoration-transparent underline-offset-2 transition-colors group-hover:decoration-[var(--vph-line)] group-focus-visible:decoration-[var(--vph-line)] sm:text-sm">{label}</dt>
                            <dd className="text-[clamp(.95rem,4vw,2.1rem)] font-bold leading-tight tracking-tight tabular-nums text-foreground">{value}</dd>
                        </Link>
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
                <div className="grid gap-3 md:grid-cols-2 md:gap-5 lg:grid-cols-3 lg:gap-6">
                    {letters.map(letter => <ScrisoareCard key={letter.id} letter={letter} />)}
                </div>
            ) : (
                <p className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">Momentan nu sunt dorințe noi. Revino pentru următoarele scrisori verificate.</p>
            )}
        </>
    )
}

async function HomeAwaitingProof({ work }: { work: ReturnType<typeof getAwaitingProofLetters> }) {
    const letters = await work
    if (!letters.length) return null
    return (
        <section aria-labelledby="home-awaiting-proof" className="mt-6 border-t border-border pt-5 sm:mt-12 sm:pt-8">
            <h2 id="home-awaiting-proof" className="text-xl font-bold tracking-tight text-foreground sm:text-3xl">În așteptarea dovezii</h2>
            <p className="mb-3 mt-1 text-sm leading-relaxed text-muted-foreground sm:mb-5 sm:mt-2">Le păstrăm aici până când dovada livrării este verificată și publicată la Impact. Pentru dorințele care acceptă încă donații, poți contribui și după atingerea țintei; surplusul neutilizat ajută alte dorințe, cu acordul donatorului.</p>
            <div className="grid gap-3 md:grid-cols-2 md:gap-5 lg:grid-cols-3 lg:gap-6">
                {letters.map(letter => <ScrisoareCard key={letter.id} letter={letter} />)}
            </div>
        </section>
    )
}

async function HomeMonthlySupport() {
    const session = await getSession()
    if (session?.role === "PARTNER") return null
    return (
        <section aria-label="Sprijin lunar pentru asociație" className="border-y border-border bg-[var(--vph-sand)] px-4 py-6 sm:px-8 sm:py-16">
            <div className="mx-auto max-w-4xl"><MonthlySupportCard initialAmount={25} /></div>
        </section>
    )
}
