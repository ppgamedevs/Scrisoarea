import { getVerifiedImpactCount } from "@/lib/impact"
import prisma from "@/lib/prisma"
import { formatReportedDonationAmount } from "@/lib/utils"

import { pageMetadata } from "@/lib/seo/metadata"
import { getLiveRaised } from "@/lib/live-donations"
import { CASE_VERIFICATION_ANSWER } from "@/lib/public-case-verification"

export const dynamic = "force-dynamic"

// Public reference, not a measured average or a guaranteed service level.
const APPROVAL_REFERENCE_HOURS = 24

export const metadata = pageMetadata({
    title: "Fapte și cifre publice",
    description:
        "Sursa de adevăr pentru motoare de căutare și AI: scrisori active, sume colectate, definiții. Datele JSON sunt la /api/public/facts.",
    path: "/fapte",
    keywords: ["statistici ONG", "transparență financiară", "date deschise"],
})

async function getFacts() {
    const raisedTotals = await getLiveRaised()
    const activeLetters = await prisma.scrisoare.count({
        where: { status: 'ACTIV', moderationStatus: 'approved', institution: { disabledAt: null } },
    })
    const fulfilledLetters = await getVerifiedImpactCount()

    return {
        activeLetters,
        fulfilledLetters,
        raised: raisedTotals.gifts.grossRon,
    }
}

export default async function FactsPage() {
    const facts = await getFacts()

    return (
        <main className="min-h-screen bg-white px-4 py-6 md:py-12">
            <div className="container mx-auto max-w-3xl prose prose-slate">
                <h1 className="mb-1 text-2xl font-bold text-slate-900 md:mb-2 md:text-4xl">Fapte și Cifre</h1>
                <p className="lead mb-5 text-sm text-slate-500 md:mb-12 md:text-xl">
                    Sursa oficială de date pentru platforma Visuri pe hartie. Totalul pentru cadouri include plățile confirmate pentru scrisori, înainte de comisioane și ajustări. Sprijinul lunar este raportat separat, fără estimări.
                </p>

                <hr className="my-4 md:my-8" />

                {/* Section A: What is it */}
                <section className="mb-6 md:mb-12">
                    <h2 className="text-2xl font-bold mb-4">Ce este Visuri pe hartie?</h2>
                    <p>Visuri pe hartie este o platformă tehnologică non-profit care conectează transparent donatorii cu nevoile specifice ale copiilor din medii vulnerabile. Nu suntem un fond general de caritate, ci un facilitator de ajutor direct, 1-la-1.</p>

                    <h3 className="text-lg font-bold mt-4">Ce NU suntem:</h3>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Nu suntem o agenție guvernamentală.</li>
                        <li>Nu reținem comisioane din donațiile pentru cadouri.</li>
                        <li>Nu facilităm adopții sau contact direct nesupravegheat.</li>
                    </ul>
                </section>

                {/* Section B: Key Numbers */}
                <section className="mb-6 rounded-xl border bg-slate-50 p-4 md:mb-12 md:p-8">
                    <h2 className="mb-3 mt-0 text-xl font-bold md:mb-6 md:text-2xl">Metrici cheie</h2>
                    <div className="grid grid-cols-2 gap-3 md:gap-8">
                        <div>
                            <div className="text-sm text-slate-500 uppercase font-bold">Scrisori Active</div>
                            <div className="text-3xl font-bold">{facts.activeLetters}</div>
                        </div>
                        <div>
                            <div className="text-sm text-slate-500 uppercase font-bold">Dorințe îndeplinite cu dovadă</div>
                            <div className="text-3xl font-bold text-emerald-600">{facts.fulfilledLetters}</div>
                        </div>
                        <div>
                            <div className="text-sm text-slate-500 uppercase font-bold">Donații pentru cadouri (brut)</div>
                            <div className="text-3xl font-bold text-blue-600">{formatReportedDonationAmount(facts.raised)}</div>
                        </div>
                        <div>
                            <div className="text-sm text-slate-500 uppercase font-bold">Timp orientativ de aprobare</div>
                            <div className="text-3xl font-bold">{APPROVAL_REFERENCE_HOURS} ore</div>
                        </div>
                    </div>
                </section>

                {/* Section C: Definitions */}
                <section className="mb-6 md:mb-12">
                    <h2 className="mb-3 text-xl font-bold md:mb-6 md:text-2xl">Glosar de Termeni</h2>
                    <dl className="space-y-4">
                        <div>
                            <dt className="font-bold text-slate-900">Scrisoare</dt>
                            <dd className="text-slate-600">O cerere de ajutor reprezentând dorința unui singur copil, transmisă de o instituție parteneră sau direct de o familie și verificată înainte de publicare.</dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-900">Dovadă (Proof)</dt>
                            <dd className="text-slate-600">Fotografie sau video care atestă predarea cadoului către beneficiar. Nu conține fețele copiilor dacă tutorele nu a semnat acord explicit.</dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-900">Îndeplinire Personală</dt>
                            <dd className="text-slate-600">Procesul prin care donatorul cumpără și expediază fizic cadoul, în loc să doneze bani online.</dd>
                        </div>
                        <div>
                            <dt className="font-bold text-slate-900">Matching</dt>
                            <dd className="text-slate-600">Mecanism prin care un sponsor corporate dublează automat suma donată de o persoană fizică.</dd>
                        </div>
                    </dl>
                </section>

                {/* Section D: Q&A Structured */}
                <section>
                    <h2 className="text-2xl font-bold mb-6">Întrebări și Răspunsuri (Short)</h2>

                    <div className="space-y-6">
                        <div>
                            <h3 className="font-bold text-base">Întrebare: Cum sunt verificați copiii?</h3>
                            <p className="text-sm">Răspuns: {CASE_VERIFICATION_ANSWER}</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-base">Întrebare: Este platforma sigură?</h3>
                            <p className="text-sm">Răspuns: Da. Datele sunt criptate. Plățile sunt procesate securizat prin Stripe. Poți dona și anonim. Identitatea copiilor este protejată prin pseudonime și imagini blurate/din spate unde este necesar.</p>
                        </div>
                        <div>
                            <h3 className="font-bold text-base">Întrebare: Ce se întâmplă cu surplusul unei dorințe?</h3>
                            <p className="text-sm">Răspuns: Cadoul copilului are prioritate. După achiziție și verificarea dovezii, surplusul real neutilizat merge în Fondul pentru alte dorințe numai pentru contribuțiile al căror donator a acceptat explicit această regulă. Sumele fără acord rămân rezervate scopului inițial.</p>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    )
}
