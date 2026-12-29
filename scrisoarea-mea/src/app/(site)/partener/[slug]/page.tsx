import prisma from "@/lib/prisma"
import { notFound } from "next/navigation"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { Badge } from "@/components/ui/badge"
import { ExternalLink, CheckCircle2 } from "lucide-react"
import { Metadata } from 'next'
import { generateOrganizationSchema } from "@/lib/seo/jsonld"
import { pendingReservationInclude } from "@/lib/letters"
import { getVerifiedImpactCount } from "@/lib/impact"
import {
    INDIVIDUAL_CASES_PROFILE_DESCRIPTION,
    institutionPublicDisplayName,
    isIndividualCasesProfile,
} from "@/lib/individual-cases-partner"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params
    const partner = await prisma.institution.findUnique({ where: { slug, disabledAt: null, verified: true } })
    if (!partner) return { title: 'Partener inexistent', robots: { index: false, follow: false } }

    const name = institutionPublicDisplayName(partner)
    const { pageMetadata } = await import("@/lib/seo/metadata")
    return pageMetadata({
        title: `${name} — partener verificat`,
        description:
            partner.descriptionPublic?.substring(0, 160) ||
            `Profil oficial ${name} (${partner.city}, ${partner.county}). Instituție verificată pe visuripehartie.ro.`,
        path: `/partener/${slug}`,
        keywords: [name, partner.county, partner.city, "partener verificat"],
    })
}

export default async function PartnerPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const partner = await prisma.institution.findUnique({
        where: { slug, disabledAt: null, verified: true },
        include: {
            scrisori: {
                where: {
                    moderationStatus: 'approved',
                    status: { in: ['ACTIV', 'FINANTAT', 'IN_ACHIZITIE', 'EXPEDIATA', 'LIVRAT'] },
                },
                orderBy: { createdAt: 'desc' },
                include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude(), proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } } }
            }
        }
    })

    if (!partner) notFound()

    const fulfilledCount = await getVerifiedImpactCount(partner.id)
    const jsonLd = {
        ...generateOrganizationSchema(),
        name: institutionPublicDisplayName(partner),
        description: partner.descriptionPublic,
        url: partner.website
    }

    return (
        <main className="min-h-screen bg-slate-50">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            {/* Header */}
            <div className="bg-white border-b">
                <div className="container mx-auto px-4 py-5 md:py-12">
                    <div className="flex flex-col items-start gap-4 md:flex-row md:gap-8">
                        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border bg-slate-100 text-2xl font-bold text-slate-300 md:h-24 md:w-24 md:text-3xl">
                            {partner.logoUrl ? <img src={partner.logoUrl} className="w-full h-full object-cover" alt="Logo" /> : institutionPublicDisplayName(partner).charAt(0)}
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{institutionPublicDisplayName(partner)}</h1>
                                {partner.verified && (
                                    <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-none gap-1 pl-1 pr-2">
                                        <CheckCircle2 className="w-3 h-3" /> Partener Verificat
                                    </Badge>
                                )}
                            </div>
                            <p className="text-slate-500 mb-4 flex items-center gap-2">
                                <span>{partner.county}, {partner.city}</span>
                                {partner.website && (
                                    <>
                                        <span>•</span>
                                        <a href={partner.website} target="_blank" rel="noopener noreferrer" className="flex items-center hover:underline text-blue-600">
                                            {partner.website.replace(/^https?:\/\//, '')} <ExternalLink className="w-3 h-3 ml-1" />
                                        </a>
                                    </>
                                )}
                            </p>
                            <p className="text-slate-700 max-w-2xl leading-relaxed">
                                {partner.descriptionPublic ||
                                    (isIndividualCasesProfile(partner.profileKind)
                                        ? INDIVIDUAL_CASES_PROFILE_DESCRIPTION
                                        : "Această instituție nu a adăugat încă o descriere publică.")}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats & Trust Block */}
            <div className="container relative z-10 mx-auto mb-5 px-4 -mt-3 md:-mt-8 md:mb-12">
                <div className="grid grid-cols-1 items-center gap-3 rounded-xl border bg-white p-4 shadow-sm md:grid-cols-3 md:gap-8 md:p-6">
                    <div>
                        <div className="text-sm text-slate-500 uppercase font-bold text-xs tracking-wider mb-1">Impact Total</div>
                        <div className="text-2xl font-bold">{partner.scrisori.length} Scrisori Publicate</div>
                    </div>
                    <div>
                        <div className="text-sm text-slate-500 uppercase font-bold text-xs tracking-wider mb-1">Dorințe îndeplinite cu dovadă</div>
                        <div className="text-2xl font-bold text-emerald-600">{fulfilledCount} Visuri împlinite</div>
                    </div>
                    <div className="bg-blue-50 p-4 rounded-lg flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-800">
                                {isIndividualCasesProfile(partner.profileKind) ? (
                                    <>
                                        <strong>Cazuri administrate de ONG.</strong> <br />
                                        Scrisorile apar public numai după verificarea și moderarea echipei Visuri pe hârtie.
                                    </>
                                ) : (
                                    <>
                                        <strong>Instituție Verificată.</strong> <br />
                                        Această organizație a fost auditată legal și operațional înainte de a primi dreptul de a publica cazuri.
                                    </>
                                )}
                            </div>
                    </div>
                </div>
            </div>

            {/* Active Letters */}
            <div className="container mx-auto px-4 pb-10 md:pb-20">
                <h2 className="mb-3 text-xl font-bold md:mb-6 md:text-2xl">Cazuri Active ({partner.scrisori.length})</h2>
                {partner.scrisori.length === 0 ? (
                    <p className="text-slate-500 italic">Nu există scrisori active momentan.</p>
                ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
                        {partner.scrisori.map(l => (
                            <ScrisoareCard key={l.id} letter={l} />
                        ))}
                    </div>
                )}
            </div>
        </main>
    )
}
