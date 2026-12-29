import prisma from "@/lib/prisma"
import { publicTargetAmount } from "@/lib/letter-moderation"
import { FundTxType } from "@/lib/fund"
import { fundedContributorName, isNgoQueueLetter } from "@/lib/ngo-fulfillment"
import { FundedLetterCard, type FundedLetterCardData } from "@/components/admin/funded-letter-card"
import { republishReopenedApprovedProofs } from "@/lib/publish-reviewed-proof"

function formatDay(value?: Date | null) {
    return value ? value.toLocaleDateString("ro-RO") : null
}

export async function FundedLettersPanel() {
    await republishReopenedApprovedProofs()
    const letters = await prisma.scrisoare.findMany({
        where: {
            moderationStatus: { in: ["approved", "fulfilled"] },
            institution: { disabledAt: null },
        },
        include: {
            institution: { select: { name: true, publicName: true } },
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: true,
            proofs: {
                select: { id: true, url: true, type: true, moderationStatus: true },
                orderBy: { createdAt: "desc" },
            },
            donations: {
                where: { status: "SUCCEEDED" },
                select: { donorName: true, isAnonymous: true, amount: true, paidAt: true, createdAt: true },
                orderBy: { createdAt: "asc" },
            },
            fundTransfersTo: {
                where: { type: FundTxType.FUND_ALLOCATION_TO_LETTER },
                select: { amount: true, createdAt: true },
                orderBy: { createdAt: "asc" },
            },
        },
    })

    const queue = letters
        .filter((letter) => isNgoQueueLetter(letter))
        .sort((a, b) => {
            const aDate = a.fundedAt || a.donations[0]?.paidAt || a.donations[0]?.createdAt || a.updatedAt
            const bDate = b.fundedAt || b.donations[0]?.paidAt || b.donations[0]?.createdAt || b.updatedAt
            return aDate.getTime() - bDate.getTime()
        })

    const cards: FundedLetterCardData[] = queue.map((letter) => ({
        letterId: letter.id,
        publicCode: letter.publicCode,
        slug: letter.slug,
        childFirstName: letter.childFirstName,
        institutionName: letter.institution.publicName || letter.institution.name,
        collected: Number(letter.collectedAmount),
        target: publicTargetAmount(letter),
        proofApproved: letter.proofApproved,
        contributors: [
            ...letter.donations.map((donation) => ({
                name: fundedContributorName(donation),
                amount: Number(donation.amount),
                date: formatDay(donation.paidAt || donation.createdAt),
            })),
            ...letter.fundTransfersTo.map((transfer) => ({
                name: fundedContributorName({ fromFund: true }),
                amount: Number(transfer.amount),
                date: formatDay(transfer.createdAt),
            })),
        ],
        proofs: letter.proofs,
    }))

    return (
        <div className="space-y-6">
            <div className="rounded-xl border bg-white p-4 sm:p-5 space-y-2">
                <h2 className="text-lg font-bold text-slate-900">Finanțate</h2>
                <p className="text-sm text-slate-500">
                    Scrisori cu obiectivul atins din donații pe site. Vezi cine a finanțat fiecare dorință
                    și încarcă dovada foto sau video după ce cadoul a ajuns la copil.
                </p>
            </div>

            {cards.length === 0 ? (
                <p className="text-sm text-slate-500 rounded-xl border bg-white p-6 text-center">
                    Nu există scrisori finanțate în așteptare.
                </p>
            ) : (
                <section className="space-y-4">
                    {cards.map((card) => (
                        <FundedLetterCard key={card.letterId} data={card} />
                    ))}
                </section>
            )}
        </div>
    )
}

export async function countFundedQueue() {
    await republishReopenedApprovedProofs()
    const letters = await prisma.scrisoare.findMany({
        where: { moderationStatus: { in: ["approved", "fulfilled"] } },
        include: {
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: { select: { awaitingProof: true } },
        },
    })
    return letters.filter((letter) => isNgoQueueLetter(letter)).length
}
