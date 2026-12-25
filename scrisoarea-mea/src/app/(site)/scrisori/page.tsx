import prisma from "@/lib/prisma"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { LetterFilters } from "@/components/letters/letter-filters"
import { ScrisoareCard } from "@/components/ui/scrisoare-card"
import { JsonLd } from "@/components/seo/json-ld"
import { Prisma } from "@prisma/client"
import { LetterModeration, publicClosedLettersWhere, publicCompleteLettersWhere, publicTargetAmount, publicWishlistWhere } from "@/lib/letter-moderation"
import { newLettersWhere } from "@/lib/new-letter"
import { LETTER_CATEGORIES } from "@/lib/seo/categories"
import { generateBreadcrumbSchema, generateCollectionPageSchema, generateItemListSchema } from "@/lib/seo/jsonld"
import { pageMetadata } from "@/lib/seo/metadata"
import { pendingReservationInclude } from "@/lib/letters"
import { ListingScrollRestore } from "@/components/letters/listing-scroll-restore"
import { Suspense } from "react"

export const revalidate = 600

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const params = await searchParams
    const q = typeof params.q === "string" ? params.q : undefined
    return pageMetadata({
        title: q ? `Căutare: ${q} — scrisori verificate` : "Scrisori verificate ale copiilor din România",
        description:
            "Alege o scrisoare verificată și îndeplinește o dorință concretă. Fără comision, cu dovadă după livrare. Publicăm doar prenumele copilului.",
        path: "/scrisori",
        keywords: ["scrisori copii", "donație verificată", "Moș Crăciun", "ONG România"],
        noIndex: Boolean(q),
    })
}

export default async function ScrisoriPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const params = await searchParams
    const q = typeof params.q === "string" ? params.q : undefined
    const category = typeof params.category === "string" && params.category !== "all" ? params.category : undefined
    const requestedStatus = typeof params.status === "string" ? params.status : undefined
    const normalizedStatus = requestedStatus === "INCHIS" ? "FINANTAT" : requestedStatus
    const status = normalizedStatus === "all" ? undefined : normalizedStatus || "ACTIV"
    const sort = typeof params.sort === "string" ? params.sort : "newest"

    const searchWhere: Prisma.ScrisoareWhereInput | undefined = q
        ? {
            OR: [
                { childFirstName: { contains: q } },
                { wishList: { contains: q } },
                { items: { contains: q } },
            ],
        }
        : undefined

    let where: Prisma.ScrisoareWhereInput = {
        ...publicWishlistWhere,
    }

    if (status === "FINANTAT") {
        where = { ...publicCompleteLettersWhere }
    } else if (!status) {
        where = {
            institution: { disabledAt: null },
            OR: [publicWishlistWhere, publicClosedLettersWhere],
        }
    } else if (status === "NOU") {
        // Nou is a 14-day tag, not the stored status. Complete and closed letters are excluded.
        const fresh = newLettersWhere()
        where.createdAt = fresh.createdAt
        where.status = fresh.status
        where.moderationStatus = LetterModeration.APPROVED
        where.externallyFulfilledAt = null
    } else if (status === "PARTIAL") {
        where.status = "ACTIV"
        where.moderationStatus = LetterModeration.APPROVED
        where.collectedAmount = { gt: 0 }
    } else if (q && !requestedStatus) {
        where = {
            institution: { disabledAt: null },
            OR: [
                { ...publicWishlistWhere, status: "ACTIV", moderationStatus: LetterModeration.APPROVED },
                publicClosedLettersWhere,
            ],
        }
    } else if (status) {
        where.status = status
        where.moderationStatus = LetterModeration.APPROVED
    }

    if (category) where.category = category
    if (searchWhere) where.AND = searchWhere

    const letters = (await prisma.scrisoare.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: { institution: true, campaign: true, fulfillmentClaims: pendingReservationInclude(), proofs: { where: { moderationStatus: "APPROVED" }, select: { moderationStatus: true, url: true } } },
    })).filter((letter) => {
        if (status !== "PARTIAL") return true
        const collected = Number(letter.collectedAmount)
        return collected > 0 && collected < publicTargetAmount(letter)
    })

    if (sort === "remaining") {
        letters.sort((a, b) => {
            const remainingA = Number(a.approvedTargetAmount ?? a.targetAmount) - Number(a.collectedAmount)
            const remainingB = Number(b.approvedTargetAmount ?? b.targetAmount) - Number(b.collectedAmount)
            return remainingA - remainingB
        })
    }

    return (
        <main className="min-h-screen bg-background pb-10 md:pb-20">
            <Suspense fallback={null}>
                <ListingScrollRestore />
            </Suspense>
            <JsonLd
                data={[
                    generateCollectionPageSchema(
                        "Scrisori verificate",
                        "Dorințe ale copiilor din România, publicate doar după verificarea instituției.",
                        "/scrisori"
                    ),
                    generateBreadcrumbSchema([
                        { name: "Acasă", url: "/" },
                        { name: "Scrisori", url: "/scrisori" },
                    ]),
                    generateItemListSchema(
                        "Scrisori active",
                        letters.slice(0, 20).map((letter) => ({
                            name: `Dorința lui ${letter.childFirstName}`,
                            url: `/scrisori/${letter.slug || letter.id}`,
                        })),
                        "/scrisori"
                    ),
                ]}
            />
            <div className="border-b border-border bg-[var(--vph-paper)] px-4 py-3 md:mb-8 md:py-12">
                <div className="container mx-auto">
                    <h1 className="text-xl font-bold text-foreground md:mb-2 md:text-3xl">Toate scrisorile verificate</h1>
                    <p className="mt-1 max-w-2xl text-sm text-muted-foreground max-md:hidden md:text-base">
                        Alege o poveste și ajută la îndeplinirea unei dorințe. Fiecare scrisoare este verificată înainte de publicare.
                    </p>
                    <div className="mt-3 hidden flex-wrap gap-2 md:mt-6 md:flex">
                        {LETTER_CATEGORIES.map((item) => (
                            <Link
                                key={item.slug}
                                href={`/scrisori/categorie/${item.slug}`}
                                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm hover:border-teal-400 hover:text-teal-800"
                            >
                                {item.label}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>

            <div className="container mx-auto px-4 pt-3 md:pt-0">
                <LetterFilters
                    key={`${q || ""}|${typeof params.category === "string" ? params.category : "all"}|${typeof params.status === "string" ? params.status : "ACTIV"}|${sort}`}
                    resultCount={letters.length}
                />

                {letters.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center md:py-20">
                        <p className="text-base font-medium text-slate-400 md:text-xl">Nu am găsit scrisori conform filtrelor tale.</p>
                        <Button variant="link" asChild className="mt-2"><Link href="/scrisori">Resetează filtrele</Link></Button>
                    </div>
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
