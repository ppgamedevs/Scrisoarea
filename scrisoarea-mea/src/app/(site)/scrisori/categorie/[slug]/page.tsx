import prisma from "@/lib/prisma"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { JsonLd } from "@/components/seo/json-ld"
import { publicWishlistWhere } from "@/lib/letter-moderation"
import { LETTER_CATEGORIES, resolveCategory } from "@/lib/seo/categories"
import { generateBreadcrumbSchema, generateCollectionPageSchema, generateItemListSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"
import { pendingReservationInclude } from "@/lib/letters"

// Letter visibility and partner suspension must apply on the next request.
export const dynamic = "force-dynamic"

export function generateStaticParams() {
    return LETTER_CATEGORIES.map((category) => ({ slug: category.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const category = resolveCategory(slug)
    if (!category) return { title: "Categorie inexistentă" }
    return pageMetadata({
        title: category.title,
        description: category.description,
        path: `/scrisori/categorie/${category.slug}`,
        keywords: category.keywords,
    })
}

export default async function CategoryLettersPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const category = resolveCategory(slug)
    if (!category) notFound()

    const letters = await prisma.scrisoare.findMany({
        where: {
            ...publicWishlistWhere,
            category: category.value,
        },
        orderBy: { createdAt: "desc" },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude(), proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } } },
    })

    return (
        <main className="min-h-screen bg-background pb-10 md:pb-20">
            <JsonLd
                data={[
                    generateCollectionPageSchema(category.title, category.description, `/scrisori/categorie/${category.slug}`),
                    generateBreadcrumbSchema([
                        { name: "Acasă", url: "/" },
                        { name: "Scrisori", url: "/scrisori" },
                        { name: category.label, url: `/scrisori/categorie/${category.slug}` },
                    ]),
                    generateItemListSchema(
                        category.title,
                        letters.map((letter) => ({
                            name: `Dorința lui ${letter.childFirstName}`,
                            url: `/scrisori/${letter.slug || letter.id}`,
                        })),
                        `/scrisori/categorie/${category.slug}`
                    ),
                ]}
            />
            <div className="mb-3 border-b border-border bg-[var(--vph-paper)] px-4 py-3 md:mb-8 md:py-12">
                <div className="container mx-auto max-w-5xl">
                    <p className="mb-1 text-sm text-muted-foreground md:mb-2">
                        <Link href="/scrisori" className="inline-flex min-h-11 items-center hover:underline md:min-h-0">Toate scrisorile</Link>
                        {" / "}
                        {category.label}
                    </p>
                    <h1 className="mb-1 text-xl font-bold text-foreground md:mb-3 md:text-3xl">{category.title}</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground max-md:line-clamp-2 md:text-base">{category.description}</p>
                </div>
            </div>
            <div className="container mx-auto px-4">
                {letters.length === 0 ? (
                    <p className="py-10 text-center text-slate-500 md:py-16">Nu sunt scrisori publice în această categorie acum.</p>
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
