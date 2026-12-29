import prisma from "@/lib/prisma"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { JsonLd } from "@/components/seo/json-ld"
import { LetterModeration, publicWishlistWhere } from "@/lib/letter-moderation"
import { slugifyRo } from "@/lib/seo/categories"
import { generateBreadcrumbSchema, generateCollectionPageSchema, generateItemListSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"
import { pendingReservationInclude } from "@/lib/letters"

// Letter visibility and partner suspension must apply on the next request.
export const dynamic = "force-dynamic"

export async function generateStaticParams() {
    try {
        const institutions = await prisma.institution.findMany({
            where: {
                disabledAt: null,
                scrisori: {
                    some: { moderationStatus: { in: [LetterModeration.APPROVED, "APPROVED"] } },
                },
            },
            select: { county: true },
        })
        const slugs = [...new Set(institutions.map((row) => slugifyRo(row.county)).filter(Boolean))]
        return slugs.map((slug) => ({ slug }))
    } catch {
        return []
    }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const county = await findCountyName(slug)
    if (!county) return { title: "Județ inexistent" }
    return pageMetadata({
        title: `Scrisori verificate din județul ${county}`,
        description: `Donează pentru copii din județul ${county}. Scrisori încărcate de ONG-uri și școli verificate pe Visuri pe hârtie.`,
        path: `/scrisori/judet/${slug}`,
        keywords: [county, `donație copii ${county}`, `ONG ${county}`, "scrisori verificate"],
    })
}

async function findCountyName(slug: string) {
    const institutions = await prisma.institution.findMany({ where: { disabledAt: null }, select: { county: true } })
    return institutions.find((row) => slugifyRo(row.county) === slug)?.county
}

export default async function CountyLettersPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const county = await findCountyName(slug)
    if (!county) notFound()

    const letters = await prisma.scrisoare.findMany({
        where: {
            ...publicWishlistWhere,
            institution: { county, disabledAt: null },
        },
        orderBy: { createdAt: "desc" },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude(), proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } } },
    })

    const path = `/scrisori/judet/${slug}`

    return (
        <main className="min-h-screen bg-background pb-10 md:pb-20">
            <JsonLd
                data={[
                    generateCollectionPageSchema(
                        `Scrisori din județul ${county}`,
                        `Dorințe verificate ale copiilor ajutați de instituții din ${county}.`,
                        path
                    ),
                    generateBreadcrumbSchema([
                        { name: "Acasă", url: "/" },
                        { name: "Scrisori", url: "/scrisori" },
                        { name: county, url: path },
                    ]),
                    generateItemListSchema(
                        `Scrisori din ${county}`,
                        letters.map((letter) => ({
                            name: `Dorința lui ${letter.childFirstName}`,
                            url: `/scrisori/${letter.slug || letter.id}`,
                        })),
                        path
                    ),
                ]}
            />
            <div className="mb-3 border-b border-border bg-[var(--vph-paper)] px-4 py-3 md:mb-8 md:py-12">
                <div className="container mx-auto max-w-5xl">
                    <p className="mb-1 text-sm text-muted-foreground md:mb-2">
                        <Link href="/scrisori" className="inline-flex min-h-11 items-center hover:underline md:min-h-0">Toate scrisorile</Link>
                        {" / "}
                        {county}
                    </p>
                    <h1 className="mb-1 text-xl font-bold text-foreground md:mb-3 md:text-3xl">Scrisori verificate din județul {county}</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground max-md:line-clamp-2 md:text-base">
                        Aceste scrisori sunt publicate de instituții partenere din {county}. Livrarea se face la sediul partenerului, nu la adresa copilului.
                    </p>
                </div>
            </div>
            <div className="container mx-auto px-4">
                {letters.length === 0 ? (
                    <p className="text-center text-slate-500 py-10 md:py-16">Nu sunt scrisori publice din acest județ acum.</p>
                ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
                        {letters.map((letter) => (
                            <ScrisoareCard key={letter.id} letter={letter} />
                        ))}
                    </div>
                )}
            </div>
        </main>
    )
}
