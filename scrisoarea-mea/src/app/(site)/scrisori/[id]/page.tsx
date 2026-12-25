import prisma from "@/lib/prisma"
import { notFound } from "next/navigation"
import { formatCurrency } from "@/lib/utils"
import Link from "next/link"
import { getSession } from "@/lib/auth"
import { Progress } from "@/components/ui/progress"
import DonationModule from "@/components/donation-module"
import FulfillmentModule from "@/components/fulfillment-module"
import { Badge } from "@/components/ui/badge"
import { InDeliveryTag, ReservedHoursTag } from "@/components/letters/reserved-tag"
import { Metadata } from 'next'
import { permanentRedirect } from "next/navigation"
import { generateBreadcrumbSchema, generateLetterSchema } from "@/lib/seo/jsonld"
import { JsonLd } from "@/components/seo/json-ld"
import { pageMetadata } from "@/lib/seo/metadata"
import { categoryLabel, resolveCategory } from "@/lib/seo/categories"
import { ogImageUrl } from "@/lib/seo/site"
import { Sparkles, Heart } from "lucide-react"
import { canManageLetter } from "@/lib/permissions"
import {
    LetterModeration,
    isExternallyFulfilled,
    normalizeModerationStatus,
    publicTargetAmount,
} from "@/lib/letter-moderation"
import { getFundAllocatedToLetter, getSurplusTransferredFromLetter, getLegacyExternalTransferredFromLetter } from "@/lib/fund"
import { acceptsMoneyDonation } from "@/lib/surplus-policy"
import { parseWishlistItems, publicItemPrice } from "@/lib/letter-items"
import {
    institutionPublicDisplayName,
    isIndividualCasesProfile,
    publicLetterPartnerExplanation,
} from "@/lib/individual-cases-partner"

import PartnerActionsPanel from "@/components/partner-actions-panel"
import { LetterPhotoZoom } from "@/components/letters/letter-photo-zoom"
import { Button } from "@/components/ui/button"
import { isNewLetter } from "@/lib/new-letter"
import { StickyDonationBar } from "@/components/letters/sticky-donation-bar"
import { LetterBackLink } from "@/components/letters/letter-back-link"
import { ImpactProof } from "@/components/impact/impact-proof"
import { hasVerifiedPublicImpactProof, publicProofUrl } from "@/lib/impact-display"

export const revalidate = 3600

export async function generateStaticParams() {
    try {
        const letters = await prisma.scrisoare.findMany({
            where: {
                institution: { disabledAt: null },
                moderationStatus: {
                    in: [
                        LetterModeration.APPROVED,
                        LetterModeration.FULFILLED,
                        LetterModeration.EXTERNALLY_FULFILLED,
                        "APPROVED",
                    ],
                },
            },
            select: { slug: true, id: true },
            take: 2000,
        })
        return letters.map((letter) => ({ id: letter.slug || letter.id }))
    } catch {
        return []
    }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await params
    const letter = await prisma.scrisoare.findFirst({
        where: {
            OR: [{ slug: id }, { id }],
            institution: { disabledAt: null },
            moderationStatus: {
                in: [LetterModeration.APPROVED, LetterModeration.FULFILLED, "APPROVED"],
            },
        },
        include: { institution: true },
    })

    if (!letter) return { title: "Dorință inexistentă", robots: { index: false, follow: false } }

    const target = publicTargetAmount(letter)
    const remaining = Math.max(0, target - Number(letter.collectedAmount))
    const location = [letter.institution?.city, letter.institution?.county].filter(Boolean).join(", ")
    const category = categoryLabel(letter.category)
    const title = `Donează pentru ${letter.childFirstName}, ${letter.childAge} ani${location ? ` — ${location}` : ""}`
    const individualExplanation = publicLetterPartnerExplanation(letter.institution, true)
    const description = letter.childStory?.slice(0, 150)
        || individualExplanation
        || `Scrisoare verificată pe visuripehartie.ro: ajută-l pe ${letter.childFirstName} (${letter.childAge} ani) cu ${category.toLowerCase()}.${location ? ` Caz din ${location}.` : ""} Mai sunt ${remaining} RON până la țintă.`
    const path = `/scrisori/${letter.slug || letter.id}`
    const ogUrl = ogImageUrl(`Dorința lui ${letter.childFirstName}`, letter.childStory?.slice(0, 50) || category, "Ajutor")

    return {
        ...pageMetadata({
            title,
            description,
            path,
            keywords: [letter.childFirstName, category, location, "donație copii", "scrisoare verificată"],
            image: ogUrl,
            type: "article",
        }),
        other: {
            "geo.region": "RO",
            "geo.placename": location || "România",
        },
    }
}

export default async function ScrisoarePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const session = await getSession()
    let letter = await prisma.scrisoare.findFirst({
        where: { slug: id },
        include: {
            institution: true,
            reservations: { where: { status: 'PENDING', expiresAt: { gt: new Date() } } },
            fulfillmentClaims: {
                where: {
                    status: { in: ['PENDING', 'SHIPPED', 'COMPLETED'] },
                    expiresAt: { gt: new Date() }
                }
            },
            campaign: { include: { matchingRules: { include: { sponsor: true } } } },
            proofs: true
        }
    })

    if (!letter) {
        letter = await prisma.scrisoare.findFirst({
            where: { id },
            include: {
                institution: true,
                reservations: { where: { status: 'PENDING', expiresAt: { gt: new Date() } } },
                fulfillmentClaims: {
                    where: {
                        status: { in: ['PENDING', 'SHIPPED', 'COMPLETED'] },
                        expiresAt: { gt: new Date() }
                    }
                },
                campaign: { include: { matchingRules: { include: { sponsor: true } } } },
                proofs: true
            }
        })
    }

    if (!letter || (letter.institution.disabledAt && session?.role !== "ADMIN")) notFound()

    if (letter.slug && id !== letter.slug) {
        permanentRedirect(`/scrisori/${letter.slug}`)
    }

    const moderation = normalizeModerationStatus(letter.moderationStatus)
    const isStaffOrOwner =
        session?.role === 'ADMIN' ||
        (session?.role === 'PARTNER' && session.institutionId === letter.institutionId)

    // Non-approved letters are not publicly accessible (404), except owner/admin preview
    const publiclyVisible =
        moderation === LetterModeration.APPROVED ||
        moderation === LetterModeration.FULFILLED ||
        moderation === LetterModeration.EXTERNALLY_FULFILLED

    if (!publiclyVisible && !isStaffOrOwner) {
        notFound()
    }

    const externallyFulfilled = isExternallyFulfilled(letter)
    const [fundAllocated, surplusTransferred, legacyExternalTransferred] = await Promise.all([
        getFundAllocatedToLetter(letter.id), getSurplusTransferredFromLetter(letter.id),
        externallyFulfilled ? getLegacyExternalTransferredFromLetter(letter.id) : Promise.resolve(0),
    ])
    const externalTransferred = surplusTransferred + legacyExternalTransferred

    const jsonLd = generateLetterSchema({
        ...letter,
        targetAmount: publicTargetAmount(letter),
    })
    const breadcrumbs = generateBreadcrumbSchema([
        { name: "Acasă", url: "/" },
        { name: "Scrisori", url: "/scrisori" },
        { name: categoryLabel(letter.category), url: `/scrisori/categorie/${resolveCategory(letter.category)?.slug || "altele"}` },
        { name: `Dorința lui ${letter.childFirstName}`, url: `/scrisori/${letter.slug || letter.id}` },
    ])

    // Matching Logic (View Only)
    const now = new Date()
    const activeRule = letter.campaign?.matchingRules.find((r: any) =>
        r.active &&
        r.startsAt <= now &&
        (!r.endsAt || r.endsAt >= now) &&
        Number(r.currentMatchTotal) < Number(r.maxMatchTotal)
    )

    // Calc Logic — public target is admin-approved amount only
    const paid = Number(letter.collectedAmount)
    const reserved = letter.reservations.reduce((acc: number, r: any) => acc + Number(r.amount), 0)
    const target = publicTargetAmount(letter)
    const wishlistItems = parseWishlistItems(letter.items)

    const activeClaim = letter.fulfillmentClaims[0] || null
    const ownsReservation = Boolean(
        session?.email &&
        activeClaim?.status === "PENDING" &&
        activeClaim.expiresAt > new Date() &&
        activeClaim.donorEmail?.toLowerCase() === session.email.trim().toLowerCase()
    )
    const letterClosed =
        letter.proofApproved ||
        letter.status === "INCHIS" ||
        moderation === LetterModeration.FULFILLED
    const inDelivery = Boolean(
        !letterClosed &&
        activeClaim &&
        (activeClaim.status === "SHIPPED" || activeClaim.status === "COMPLETED") &&
        activeClaim.awbNumber?.trim() &&
        activeClaim.awbProvider?.trim()
    )
    const approvedProofs = letter.proofs.filter(
        (proof) => proof.moderationStatus === "APPROVED" && publicProofUrl(proof.url)
    )
    const verifiedProof = hasVerifiedPublicImpactProof(letter)
    const ownsShipment = Boolean(
        inDelivery &&
        session?.email &&
        activeClaim?.donorEmail?.toLowerCase() === session.email.trim().toLowerCase()
    )

    const totalOccupied = paid + reserved
    const remaining = Math.max(0, target - paid)
    const percentage = target > 0 ? Math.min(100, Math.round((paid / target) * 100)) : 0
    const isFullyFunded =
        !externallyFulfilled &&
        (totalOccupied >= target || letter.status === "FINANTAT" || letter.status === "INCHIS")
    const isDonationDisabled = !acceptsMoneyDonation(letter)
    const directDonations = Math.max(0, paid - fundAllocated)
    const isVideo = letter.mediaType === 'VIDEO'

    const isManaging = canManageLetter(session, letter)
    const isPartnerLoggedIn = session?.role === 'PARTNER'
    const donationEligible =
        !isManaging &&
        !isPartnerLoggedIn &&
        !isDonationDisabled
    const stickyStatus = externallyFulfilled
        ? "Îndeplinită extern"
        : isDonationDisabled
          ? "Donații închise"
          : paid >= target
            ? "Ținta atinsă"
            : activeClaim && !ownsReservation ? "Rezervată" : "Disponibilă"

    return (
        <main className="min-h-screen bg-background pb-[calc(var(--sticky-cta-offset,5.5rem)+1rem)] font-sans lg:pb-20">
            <JsonLd data={[jsonLd, breadcrumbs]} />
            <div className="container mx-auto max-w-6xl px-4 py-3 md:py-8">
                <div className="mb-2 md:mb-6">
                    <LetterBackLink />
                </div>

                <header className="mb-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:mb-10 lg:rounded-none lg:border-0 lg:border-b lg:bg-transparent lg:pb-8 lg:shadow-none">
                    <div className="p-4 lg:p-0">
                    <div className="mb-2 flex flex-wrap gap-1.5 md:mb-4 md:gap-2">
                        <Badge variant="secondary" className="bg-secondary text-secondary-foreground hover:bg-secondary">{categoryLabel(letter.category)}</Badge>
                        {isNewLetter(letter) && (
                            <Badge className="border-none bg-[var(--vph-pine)] text-white hover:bg-[var(--vph-pine)]">Nou</Badge>
                        )}
                        {externallyFulfilled && (
                            <Badge className="bg-amber-100 text-amber-900 border-none">
                                Dorință îndeplinită extern
                            </Badge>
                        )}
                        {verifiedProof ? <Badge className="bg-emerald-100 text-emerald-800 border-none flex gap-1 items-center"><Sparkles className="w-3 h-3" /> Împlinită cu dovadă</Badge>
                            : (isFullyFunded || externallyFulfilled || ["IN_ACHIZITIE", "LIVRAT", "INCHIS"].includes(letter.status)) ? <Badge className="bg-amber-100 text-amber-900 border-none">{externallyFulfilled ? "În așteptarea dovezii" : "Finanțată · În așteptarea dovezii"}</Badge> : null}
                        {!letterClosed && activeClaim?.status === "PENDING" && activeClaim.expiresAt > new Date() ? (
                            <ReservedHoursTag expiresAt={activeClaim.expiresAt.toISOString()} />
                        ) : inDelivery ? (
                            <InDeliveryTag />
                        ) : null}
                        {activeRule && <Badge className="bg-purple-100 text-purple-800 border-none">⚡ Matching 1:1 Activ</Badge>}
                    </div>

                    <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground md:mb-4 md:text-5xl">
                        Dorința lui {letter.childFirstName}, <span className="font-light text-muted-foreground">{letter.childAge} ani</span>
                    </h1>
                    {ownsShipment && activeClaim?.awbProvider && activeClaim.awbNumber ? (
                        <p className="mb-4 text-sm text-muted-foreground">
                            Curier: <span className="font-semibold text-foreground">{activeClaim.awbProvider}</span>
                            {" · "}
                            AWB: <span className="font-semibold text-foreground">{activeClaim.awbNumber}</span>
                        </p>
                    ) : null}
                    <p data-seo-summary className="max-w-2xl text-sm leading-relaxed text-muted-foreground max-md:sr-only md:text-base">
                        {isIndividualCasesProfile(letter.institution.profileKind) ? (
                            publiclyVisible
                                ? publicLetterPartnerExplanation(letter.institution, true)
                                : "Scrisoarea este în curs de verificare și nu este încă publică."
                        ) : (
                            <>
                                Scrisoare verificată pe visuripehartie.ro. {letter.childFirstName} are {letter.childAge} ani
                                {letter.institution.county ? ` și este ajutat printr-un partener din ${letter.institution.city}, ${letter.institution.county}` : ""}.
                                Categoria: {categoryLabel(letter.category)}. Donațiile merg 100% către cadou, iar predarea se face la instituție, nu la adresa copilului.
                            </>
                        )}
                    </p>

                    <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground md:mt-2 md:text-lg">
                        <span>adusă de</span>
                        <Link href={`/partener/${letter.institution.slug}`} className="font-medium text-primary hover:underline decoration-[var(--vph-line)] underline-offset-4">
                            {institutionPublicDisplayName(letter.institution)}
                        </Link>
                        {letter.institution.verified && (
                            <span className="inline-flex items-center justify-center w-5 h-5 bg-secondary text-primary rounded-full text-[10px]" title="Verificat">✓</span>
                        )}
                    </div>
                    </div>
                    <div className="border-t border-border bg-[var(--vph-sand)] px-4 py-3 lg:hidden">
                        <div className="mb-2 flex items-end justify-between gap-3">
                            <div>
                                <p className="text-[.68rem] font-bold uppercase tracking-[.16em] text-primary">Progresul donației</p>
                                <p className="text-lg font-black text-foreground">{formatCurrency(remaining)} rămași</p>
                                <p className="text-xs text-muted-foreground">{formatCurrency(paid)} strânși din {formatCurrency(target)}</p>
                                {paid > target && !verifiedProof && <p className="mt-1 text-xs text-muted-foreground">{formatCurrency(paid - target)} peste ținta estimată; surplusul real se stabilește după achiziție.</p>}
                                {surplusTransferred > 0 && <p className="mt-1 text-xs text-primary">{formatCurrency(surplusTransferred)} transferați în Fondul pentru alte dorințe după livrare.</p>}
                            </div>
                            <span className="text-sm font-bold text-primary">{percentage}%</span>
                        </div>
                        <Progress value={percentage} className="h-2 bg-background" indicatorClassName={percentage >= 100 ? "bg-emerald-500" : "bg-primary"} />
                    </div>
                </header>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-12">
                    <div className="space-y-4 lg:col-span-7 lg:space-y-8">
                        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                            <div className="border-b border-border bg-[var(--vph-sand)] px-4 py-2.5 md:px-5">
                                <h2 className="text-sm font-bold text-foreground md:text-base">Scrisoarea</h2>
                            </div>
                            <div className="bg-slate-900">
                            {isVideo ? (
                                <div className="aspect-video relative w-full bg-black">
                                    <video
                                        src={letter.originalImgUrl}
                                        className="w-full h-full object-contain"
                                        controls
                                        poster={letter.originalImgUrl.replace('.mp4', '_thumb.jpg')}
                                    />
                                </div>
                            ) : (
                                <LetterPhotoZoom
                                    src={letter.originalImgUrl}
                                    alt={`Scrisoarea lui ${letter.childFirstName}`}
                                />
                            )}
                            </div>
                        </section>

                        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                            <div className="border-b border-border bg-[var(--vph-sand)] px-4 py-2.5 md:px-5">
                                <h2 className="text-sm font-bold text-foreground md:text-base">Povestea lui {letter.childFirstName}</h2>
                            </div>
                            <p className="px-4 py-4 text-sm italic leading-relaxed text-muted-foreground md:px-6 md:py-6 md:text-base md:leading-loose">
                                {letter.childStory || "Povestea nu a fost încă transcrisă, dar nevoia este reală și verificată."}
                            </p>
                        </section>

                        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                            <div className="border-b border-border bg-[var(--vph-sand)] px-4 py-2.5 md:px-5">
                                <h2 className="text-sm font-bold text-foreground md:text-base">Ce își dorește</h2>
                            </div>
                            <ul className="divide-y divide-border">
                                {wishlistItems.length > 0 ? (
                                    wishlistItems.map((item, idx) => {
                                        const publicPrice = publicItemPrice(item)
                                        return (
                                            <li
                                                key={idx}
                                                className="flex justify-between gap-4 px-4 py-3 text-sm md:px-5 md:py-4"
                                            >
                                                <span className="font-medium text-foreground">
                                                    {item.name}
                                                    {item.size ? ` (${item.size})` : ""}
                                                </span>
                                                {publicPrice != null ? (
                                                    <span className="font-mono text-muted-foreground">
                                                        {formatCurrency(publicPrice)}
                                                    </span>
                                                ) : null}
                                            </li>
                                        )
                                    })
                                ) : (
                                    <li className="px-4 py-4 text-foreground">{letter.wishList}</li>
                                )}
                            </ul>
                            <div className="flex items-center justify-between gap-3 border-t border-border bg-[var(--vph-paper)] px-4 py-3 md:px-5 md:py-4">
                                <p className="text-xs leading-relaxed text-muted-foreground md:text-sm">
                                    Suma necesară este stabilită de administrator după verificare.
                                </p>
                                <div className="shrink-0 text-right">
                                    <div className="text-[.68rem] font-bold uppercase tracking-[.16em] text-muted-foreground">
                                        Necesar
                                    </div>
                                    <div className="text-lg font-black text-foreground md:text-2xl">
                                        {formatCurrency(target)}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {approvedProofs.length > 0 ? (
                            <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                                <div className="border-b border-border bg-[var(--vph-sand)] px-4 py-2.5 md:px-5">
                                    <h2 className="text-sm font-bold text-foreground md:text-base">Dovada livrării</h2>
                                </div>
                                <div className="space-y-4 p-4 md:p-5">
                                    {approvedProofs.map((proof) => (
                                        <ImpactProof key={proof.id} proof={proof} detailed />
                                    ))}
                                    <Link
                                        href={`/impact/${letter.id}`}
                                        className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-800 underline-offset-4 hover:underline"
                                    >
                                        Vezi dovada pe pagina de impact
                                    </Link>
                                </div>
                            </section>
                        ) : null}

                        <details className="rounded-2xl border border-border bg-card p-4 text-sm text-foreground shadow-sm md:p-6">
                            <summary className="min-h-11 cursor-pointer font-semibold">Impact garantat și confidențialitate</summary>
                            <p className="mt-2 leading-relaxed text-muted-foreground">
                                Noi nu facilităm contactul direct pentru a proteja copiii. Dar îți promitem transparență totală: vei vedea dovada foto/video a bucuriei create, încărcată de partenerul nostru acreditat.
                            </p>
                        </details>
                    </div>

                    <div className="relative lg:col-span-5">
                        <div className="space-y-4 lg:sticky lg:top-24 lg:space-y-6">
                            <div className="space-y-4 lg:space-y-6 lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-[var(--pastel-cream)] lg:p-8 lg:shadow-xl lg:shadow-slate-200/50">
                                <section className="hidden lg:block">
                                <div className="mb-4 flex items-end justify-between">
                                    <div>
                                        <span className="text-3xl font-black text-slate-900 md:text-4xl">{formatCurrency(paid)}</span>
                                        <span className="mt-1 block text-sm font-medium text-slate-500">strânși din {formatCurrency(target)}</span>
                                    </div>
                                    {percentage >= 100 ? (
                                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                                            <Sparkles className="h-6 w-6" />
                                        </div>
                                    ) : (
                                        <div className="text-right">
                                            <span className="text-2xl font-bold text-primary">{percentage}%</span>
                                        </div>
                                    )}
                                </div>
                                <Progress value={percentage} className="mb-4 h-2.5 bg-slate-100 md:mb-6 md:h-3" indicatorClassName={percentage >= 100 ? "bg-emerald-500" : "bg-primary"} />
                                </section>

                                {externallyFulfilled ? (
                                    <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl mb-6 text-sm text-amber-950 space-y-2">
                                        <p className="font-bold">Dorință îndeplinită extern</p>
                                        <p className="leading-relaxed">
                                            Această dorință a fost îndeplinită direct de un donator.
                                        </p>
                                        {paid > 0 ? (
                                            <p className="leading-relaxed">
                                                Pentru această dorință au fost înregistrate contribuții de {formatCurrency(paid)}.
                                                {externalTransferred > 0 ? <> Registrul indică {formatCurrency(externalTransferred)} transferați în Fondul pentru alte dorințe.</> : <> Nu există încă un transfer înregistrat în fond.</>}
                                                {" "}Doar sumele neutilizate, verificate și eligibile conform acordului donatorului pot ajuta alte dorințe.
                                            </p>
                                        ) : null}
                                        <Link
                                            href="/transparenta#fondul-pentru-alte-dorinte"
                                            className="inline-flex font-semibold text-teal-800 hover:underline"
                                        >
                                            Vezi Fondul pentru alte dorințe →
                                        </Link>
                                    </div>
                                ) : null}

                                {fundAllocated > 0 ? (
                                    <div className="bg-teal-50 border border-teal-100 p-4 rounded-xl mb-6 text-sm text-teal-950 space-y-2">
                                        <p className="leading-relaxed">
                                            Din suma strânsă, {formatCurrency(fundAllocated)} provin din Fondul
                                            pentru alte dorințe.
                                        </p>
                                        <details className="text-teal-900">
                                            <summary className="cursor-pointer font-medium">
                                                Detaliu surse
                                            </summary>
                                            <ul className="mt-2 space-y-1 pl-1">
                                                <li>Donații directe: {formatCurrency(directDonations)}</li>
                                                <li>
                                                    Fondul pentru alte dorințe: {formatCurrency(fundAllocated)}
                                                </li>
                                                <li className="font-semibold">
                                                    Total: {formatCurrency(paid)}
                                                </li>
                                            </ul>
                                        </details>
                                        <Link href="/transparenta#fondul-pentru-alte-dorinte" className="inline-flex font-semibold hover:underline">
                                            Vezi fondul →
                                        </Link>
                                    </div>
                                ) : null}

                                {activeRule && (
                                    <div className="bg-purple-50 border border-purple-100 p-4 rounded-xl mb-6 text-sm relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-2 opacity-10">
                                            <Sparkles className="w-12 h-12 text-purple-900" />
                                        </div>
                                        <div className="font-bold text-purple-900 mb-1 flex items-center gap-2 relative z-10">
                                            <span>⚡ Matching Activ</span>
                                        </div>
                                        <p className="text-purple-800 relative z-10 leading-relaxed">
                                            Super-puterea ta e dublată! Pentru fiecare leu donat, <strong>{activeRule.sponsor.name}</strong> mai pune încă unul.
                                        </p>
                                    </div>
                                )}

                                {((!isDonationDisabled && !isFullyFunded && letter.status === "ACTIV") || ownsReservation || ownsShipment) && (
                                    <div className="lg:mb-6 lg:border-b lg:border-slate-100 lg:pb-6">
                                        <FulfillmentModule
                                            scrisoareId={letter.id}
                                            activeClaim={
                                                activeClaim
                                                    ? {
                                                          status: activeClaim.status,
                                                          ...(ownsReservation
                                                              ? {
                                                                    id: activeClaim.id,
                                                                    expiresAt: activeClaim.expiresAt.toISOString(),
                                                                }
                                                              : {}),
                                                      }
                                                    : null
                                            }
                                            shipment={
                                                ownsShipment && activeClaim?.awbProvider && activeClaim.awbNumber
                                                    ? { provider: activeClaim.awbProvider, awb: activeClaim.awbNumber }
                                                    : null
                                            }
                                            isLoggedIn={Boolean(session)}
                                            userEmail={session?.role === "DONOR" || session?.role === "SPONSOR" ? session.email : null}
                                            loginHref={`/login?returnTo=${encodeURIComponent(`/scrisori/${letter.slug || letter.id}`)}`}
                                            registerHref="/register"
                                        />
                                    </div>
                                )}

                                {isManaging ? (
                                    <PartnerActionsPanel
                                        scrisoareId={letter.id}
                                        institutionSlug={letter.institution.slug}
                                        status={letter.status}
                                        moderationStatus={letter.moderationStatus}
                                        proofApproved={letter.proofApproved}
                                    />
                                ) : isPartnerLoggedIn ? (
                                    <div className="bg-amber-50 p-8 rounded-xl text-center text-amber-800 border border-amber-200 shadow-sm">
                                        <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">🚧</div>
                                        <h3 className="text-lg font-bold mb-2">Cont Partener Detectat</h3>
                                        <p className="text-sm mb-4">
                                            Pentru a dona, te rugăm să folosești un cont de <strong>Donator</strong> sau <strong>Sponsor</strong>.
                                            Rolul de partener este strict pentru administrarea cazurilor.
                                        </p>
                                        <form action={async () => {
                                            "use server"
                                            const { logout } = await import("@/app/actions/auth-actions")
                                            await logout()
                                        }}>
                                            <Button type="submit" variant="outline" className="w-full border-amber-300 hover:bg-amber-100 text-amber-900">
                                                Deconectează-te
                                            </Button>
                                        </form>
                                    </div>
                                ) : (
                                    <>
                                        {activeClaim && !letterClosed && !ownsReservation ? (
                                            <div className="text-center text-sm text-amber-900 bg-amber-50 p-4 rounded-xl border border-amber-100">
                                                <p className="font-medium">O familie pregătește acest pachet.</p>
                                                {!isDonationDisabled && <p className="mt-1">Poți contribui în continuare. Orice sumă nefolosită pentru cadou ajută alte dorințe, conform acordului tău.</p>}
                                            </div>
                                        ) : null}
                                                {isDonationDisabled ? (
                                                    <div className="bg-slate-50 p-8 rounded-xl text-center text-slate-500 border border-slate-200 space-y-2">
                                                        <Heart className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                                        <p>
                                                            {externallyFulfilled
                                                                ? "Donațiile sunt închise — dorința a fost îndeplinită extern."
                                                                : verifiedProof
                                                                  ? "Dorința a fost îndeplinită cu dovadă verificată."
                                                                  : isFullyFunded || ["IN_ACHIZITIE", "LIVRAT", "INCHIS"].includes(letter.status)
                                                                    ? "Dorința este finanțată. Așteptăm dovada livrării, pe care o vom publica după verificare."
                                                                    : "Donațiile pentru această dorință sunt închise."}
                                                        </p>
                                                        {externallyFulfilled ? (
                                                            <Link
                                                                href="/transparenta#fondul-pentru-alte-dorinte"
                                                                className="inline-flex text-sm font-semibold text-teal-700 hover:underline"
                                                            >
                                                                Vezi Fondul pentru alte dorințe →
                                                            </Link>
                                                        ) : null}
                                                    </div>
                                                ) : (
                                                    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
                                                        <div className="border-b border-border bg-[var(--vph-sand)] px-4 py-2.5 lg:hidden">
                                                            <h2 className="text-sm font-bold text-foreground">Donează</h2>
                                                        </div>
                                                        <div className="p-4 lg:p-0">
                                                    <DonationModule
                                                        scrisoareId={letter.id}
                                                        remainingAmount={remaining}
                                                        isFullyFunded={paid >= target}
                                                        userEmail={session?.email}
                                                        userRole={session?.role}
                                                    />
                                                        </div>
                                                    </section>
                                                )}
                                    </>
                                )}

                                <p className="mx-auto mt-2 max-w-xs text-center text-xs text-muted-foreground lg:mt-6 lg:text-slate-400">
                                    Donațiile sunt procesate securizat prin Stripe. Poți dona și anonim.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <StickyDonationBar
                remainingAmount={remaining}
                eligible={donationEligible}
                statusLabel={stickyStatus}
                ctaLabel={paid >= target ? "Donează" : "Îndeplinește dorința"}
            />
        </main>
    )
}
