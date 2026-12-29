import Link from "next/link"
import prisma from "@/lib/prisma"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils"
import { publicTargetAmount } from "@/lib/letter-moderation"
import {
    daysSince,
    isNgoQueueLetter,
    matchesNgoFilter,
    NGO_FILTERS,
    ngoStageLabel,
} from "@/lib/ngo-fulfillment"
import { cn } from "@/lib/utils"

export async function FundedLettersPanel({ filter }: { filter?: string }) {
    const letters = await prisma.scrisoare.findMany({
        where: {
            moderationStatus: { in: ["approved", "fulfilled"] },
            institution: { disabledAt: null },
        },
        include: {
            institution: { select: { name: true, publicName: true } },
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: true,
            donations: {
                where: { status: "SUCCEEDED" },
                select: { paidAt: true, createdAt: true },
                orderBy: { createdAt: "desc" },
                take: 1,
            },
        },
    })

    const queue = letters
        .filter((letter) => isNgoQueueLetter(letter))
        .filter((letter) => matchesNgoFilter(letter, filter || "all"))
        .sort((a, b) => {
            const aDate = a.fundedAt || a.donations[0]?.paidAt || a.donations[0]?.createdAt || a.updatedAt
            const bDate = b.fundedAt || b.donations[0]?.paidAt || b.donations[0]?.createdAt || b.updatedAt
            return aDate.getTime() - bDate.getTime()
        })

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {NGO_FILTERS.map((item) => (
                    <Link
                        key={item.id}
                        href={`/admin/scrisori?tab=finantate&filter=${item.id}`}
                        className={cn(
                            "rounded-full border px-3 py-1.5 text-sm",
                            (filter || "all") === item.id ? "border-neutral-900 bg-neutral-900 text-white" : "bg-white text-neutral-700"
                        )}
                    >
                        {item.label}
                    </Link>
                ))}
            </div>
            <div className="overflow-x-auto rounded-lg bg-white shadow">
                <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="border-b bg-neutral-50">
                        <tr>
                            <th className="p-3">Cod</th>
                            <th className="p-3">Copil</th>
                            <th className="p-3">Instituție</th>
                            <th className="p-3">Țintă</th>
                            <th className="p-3">Colectat</th>
                            <th className="p-3">Finanțată</th>
                            <th className="p-3">Zile</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Acțiune</th>
                        </tr>
                    </thead>
                    <tbody>
                        {queue.map((letter) => {
                            const fundedAt = letter.fundedAt || letter.donations[0]?.paidAt || letter.donations[0]?.createdAt || null
                            const stage = ngoStageLabel(letter)
                            const action =
                                letter.status === "IN_ACHIZITIE" ? "Continuă achiziția"
                                : letter.status === "EXPEDIATA" ? "Confirmă livrarea"
                                : letter.status === "LIVRAT" || letter.ngoFulfillment?.awaitingProof ? "Închide / dovadă"
                                : "Începe achiziția"
                            return (
                                <tr key={letter.id} className="border-b last:border-0">
                                    <td className="p-3 font-mono text-xs">{letter.publicCode}</td>
                                    <td className="p-3 font-medium">{letter.childFirstName}</td>
                                    <td className="p-3">{letter.institution.publicName || letter.institution.name}</td>
                                    <td className="p-3">{formatCurrency(publicTargetAmount(letter))}</td>
                                    <td className="p-3">{formatCurrency(Number(letter.collectedAmount))}</td>
                                    <td className="p-3">{fundedAt ? fundedAt.toLocaleDateString("ro-RO") : "—"}</td>
                                    <td className="p-3">{daysSince(fundedAt) ?? "—"}</td>
                                    <td className="p-3">{stage}</td>
                                    <td className="p-3">
                                        <Button asChild size="sm">
                                            <Link href={`/admin/scrisori/${letter.id}#indeplinire`}>{action}</Link>
                                        </Button>
                                    </td>
                                </tr>
                            )
                        })}
                        {queue.length === 0 && (
                            <tr>
                                <td colSpan={9} className="p-10 text-center text-neutral-500">Nu există scrisori finanțate în această categorie.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export async function countFundedQueue() {
    const letters = await prisma.scrisoare.findMany({
        where: { moderationStatus: { in: ["approved", "fulfilled"] } },
        include: {
            fulfillmentClaims: { select: { status: true } },
            ngoFulfillment: { select: { awaitingProof: true } },
        },
    })
    return letters.filter((letter) => isNgoQueueLetter(letter)).length
}
