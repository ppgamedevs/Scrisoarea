import type { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"

const REMOVABLE_MODERATION = [
    "draft", "pending_review", "approved", "rejected", "archived",
    "DRAFT", "SUBMITTED", "APPROVED", "REJECTED",
]

export const unencumberedLetterWhere = {
    status: { in: ["NOU", "ACTIV"] },
    moderationStatus: { in: REMOVABLE_MODERATION },
    collectedAmount: 0,
    proofApproved: false,
    externallyFulfilledAt: null,
    externallyFulfilledById: null,
    externalFulfillmentNote: null,
    donations: { none: {} },
    reservations: { none: {} },
    fulfillmentClaims: { none: {} },
    proofs: { none: {} },
    fundTransfersFrom: { none: {} },
    fundTransfersTo: { none: {} },
    impactAttribution: { is: null },
    updates: { none: {} },
} satisfies Prisma.ScrisoareWhereInput

/** The intake ID is a legacy scalar link, not a Prisma relation. Keep it intact. */
export async function getRemovableAdminLetterIds(ids: string[]) {
    if (!ids.length) return new Set<string>()
    const [letters, linkedIntakes] = await Promise.all([
        prisma.scrisoare.findMany({
            where: { id: { in: ids }, ...unencumberedLetterWhere },
            select: { id: true },
        }),
        prisma.volunteerLetterIntake.findMany({
            where: { scrisoareId: { in: ids } },
            select: { scrisoareId: true },
        }),
    ])
    const imported = new Set(linkedIntakes.map((intake) => intake.scrisoareId))
    return new Set(letters.filter((letter) => !imported.has(letter.id)).map((letter) => letter.id))
}

export type DeleteLetterResult =
    | { kind: "deleted"; slug: string; moderationStatus: string }
    | { kind: "missing" | "confirmation" | "protected" }

export async function removeUnencumberedAdminLetter(
    id: string, confirmation: string, adminId: string,
): Promise<DeleteLetterResult> {
    return prisma.$transaction(async (tx) => {
        const letter = await tx.scrisoare.findUnique({
            where: { id },
            select: { publicCode: true, slug: true, moderationStatus: true },
        })
        if (!letter) return { kind: "missing" }
        if (letter.publicCode !== confirmation.trim()) return { kind: "confirmation" }

        // Check the legacy scalar link in the same transaction, then test every relation
        // in the actual DELETE, not just at the time the confirmation page was rendered.
        const intake = await tx.volunteerLetterIntake.findUnique({
            where: { scrisoareId: id },
            select: { id: true },
        })
        if (intake) return { kind: "protected" }

        const result = await tx.scrisoare.deleteMany({
            where: { id, ...unencumberedLetterWhere },
        })
        if (result.count !== 1) return { kind: "protected" }

        await tx.actionLog.create({
            data: {
                actorType: "ADMIN",
                actorId: adminId,
                actionType: "HARD_DELETE",
                targetType: "SCRISOARE",
                targetId: id,
            },
        })

        return { kind: "deleted", slug: letter.slug, moderationStatus: letter.moderationStatus }
    })
}
