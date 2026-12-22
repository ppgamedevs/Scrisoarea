import prisma from "@/lib/prisma"
import { publicTargetAmount } from "@/lib/letter-moderation"

const CONFIRMED_CLAIM_STATUSES = ["SHIPPED", "COMPLETED"] as const

function normalizeEmail(email?: string | null) {
    return (email || "").trim().toLowerCase()
}

export async function getDonorDashboardData(userId: string) {
    const user = await prisma.user.findUnique({
        where: { id: userId }
    })

    if (!user) return null

    const donorEmail = normalizeEmail(user.email)

    const [donations, claims] = await Promise.all([
        prisma.donation.findMany({
            where: {
                status: 'SUCCEEDED',
                OR: [
                    { donorEmail: user.email },
                    { donorEmail },
                    { payerUserId: userId },
                ],
            },
            include: {
                scrisoare: {
                    include: {
                        institution: true,
                        updates: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        }),
        prisma.fulfillmentClaim.findMany({
            where: {
                status: { in: [...CONFIRMED_CLAIM_STATUSES] },
                donorEmail: { not: null },
            },
            include: {
                scrisoare: {
                    include: {
                        updates: true,
                        proofs: {
                            where: { moderationStatus: "APPROVED" },
                            select: { id: true },
                            take: 1,
                        },
                    },
                },
            },
            orderBy: { updatedAt: "desc" },
        }),
    ])

    const ownedClaims = claims.filter((claim) => normalizeEmail(claim.donorEmail) === donorEmail)

    const totalDonated = donations.reduce((acc, donation) => {
        return acc + Number(donation.amount)
    }, 0)

    const impactByChildMap = new Map<string, {
        childName: string
        age: number
        imageUrl: string
        status: string
        moderationStatus: string
        proofApproved: boolean
        letterId: string
        letterValue: number
        totalGivenToThisChild: number
        fulfilledDirectly: boolean
        lastDonationDate: Date
        slug: string
        updates: unknown
        category: string
    }>()

    donations.forEach(donation => {
        if (!donation.scrisoare) return

        const existing = impactByChildMap.get(donation.scrisoareId!)
        if (!existing) {
            impactByChildMap.set(donation.scrisoareId!, {
                childName: donation.scrisoare.childFirstName,
                age: donation.scrisoare.childAge,
                imageUrl: donation.scrisoare.originalImgUrl,
                status: donation.scrisoare.status,
                moderationStatus: donation.scrisoare.moderationStatus,
                proofApproved: donation.scrisoare.proofApproved,
                letterId: donation.scrisoare.id,
                letterValue: publicTargetAmount(donation.scrisoare),
                totalGivenToThisChild: Number(donation.amount),
                fulfilledDirectly: false,
                lastDonationDate: donation.createdAt,
                slug: donation.scrisoare.slug,
                updates: donation.scrisoare.updates,
                category: donation.scrisoare.category
            })
        } else {
            existing.totalGivenToThisChild += Number(donation.amount)
            if (donation.createdAt > existing.lastDonationDate) {
                existing.lastDonationDate = donation.createdAt
            }
        }
    })

    ownedClaims.forEach((claim) => {
        if (!claim.scrisoare) return
        const existing = impactByChildMap.get(claim.scrisoareId)
        const claimDate = claim.updatedAt || claim.createdAt
        if (!existing) {
            impactByChildMap.set(claim.scrisoareId, {
                childName: claim.scrisoare.childFirstName,
                age: claim.scrisoare.childAge,
                imageUrl: claim.scrisoare.originalImgUrl,
                status: claim.scrisoare.status,
                moderationStatus: claim.scrisoare.moderationStatus,
                proofApproved: claim.scrisoare.proofApproved || claim.scrisoare.proofs.length > 0,
                letterId: claim.scrisoare.id,
                letterValue: publicTargetAmount(claim.scrisoare),
                totalGivenToThisChild: 0,
                fulfilledDirectly: true,
                lastDonationDate: claimDate,
                slug: claim.scrisoare.slug,
                updates: claim.scrisoare.updates,
                category: claim.scrisoare.category,
            })
            return
        }
        existing.fulfilledDirectly = true
        existing.proofApproved = existing.proofApproved || claim.scrisoare.proofApproved || claim.scrisoare.proofs.length > 0
        if (claimDate > existing.lastDonationDate) {
            existing.lastDonationDate = claimDate
        }
    })

    const impactGallery = Array.from(impactByChildMap.values())
        .sort((a, b) => b.lastDonationDate.getTime() - a.lastDonationDate.getTime())
    const donationGallery = impactGallery.filter((child) => child.totalGivenToThisChild > 0)
    const fulfilledGallery = impactGallery.filter((child) => child.fulfilledDirectly)
    const fulfilledWishValue = fulfilledGallery.reduce((acc, child) => acc + child.letterValue, 0)

    let badge = "Susținător"
    if (totalDonated > 500) badge = "Erou Local"
    if (totalDonated > 2000) badge = "Înger Păzitor"
    if (totalDonated > 5000) badge = "Legendă"

    return {
        user,
        stats: {
            totalDonated,
            uniqueChildrenSupported: donationGallery.length,
            badge,
            donationCount: donations.length,
            fulfilledWishCount: fulfilledGallery.length,
            fulfilledWishValue,
        },
        impactGallery,
        donationGallery,
        fulfilledGallery,
        recentDonations: donations.slice(0, 10).map(d => ({
            id: d.id,
            amount: Number(d.amount),
            date: d.createdAt,
            childName: d.scrisoare?.childFirstName || "Donație Generală",
            status: d.status,
            letterSlug: d.scrisoare?.slug || ""
        }))
    }
}
