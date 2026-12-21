import Link from "next/link"
import prisma from "@/lib/prisma"
import {
    GENERAL_FUND_SLUG,
    FUND_TX_LABELS,
    GENERAL_FUND_NAME,
    getFundBalances,
} from "@/lib/fund"
import { formatCurrency } from "@/lib/utils"

export async function TransparencyFund() {
    // Public readers should never create or modify the fund.
    const fund = await prisma.fund.findUnique({ where: { slug: GENERAL_FUND_SLUG }, select: { id: true } })
    const balances = fund
        ? await getFundBalances(fund.id)
        : { available: 0, totalIn: 0, totalOut: 0, lettersHelped: 0 }
    const transactions = fund ? await prisma.fundTransaction.findMany({
        where: { fundId: fund.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
            sourceLetter: {
                select: { id: true, slug: true },
            },
            destinationLetter: {
                select: { id: true, slug: true },
            },
        },
    }) : []

    return (
        <section id="fondul-pentru-alte-dorinte" aria-labelledby="transparency-fund-title" className="mt-8 scroll-mt-32 rounded-2xl border border-border bg-card p-4 sm:mt-12 sm:p-8">
            <h2 id="transparency-fund-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{GENERAL_FUND_NAME}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Când o dorință este îndeplinită extern după ce a primit donații, banii se transferă în acest fond și sunt folosiți exclusiv pentru alte nevoi verificate. Donațiile originale rămân în istoric, iar fiecare transfer apare separat mai jos.
            </p>
            <div className="my-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Fond disponibil" value={formatCurrency(balances.available)} emphasize />
                <StatCard label="Transferat în fond" value={formatCurrency(balances.totalIn)} />
                <StatCard label="Folosit pentru alte dorințe" value={formatCurrency(balances.totalOut)} />
                <StatCard label="Dorințe ajutate" value={String(balances.lettersHelped)} />
            </div>
            <h3 className="mb-3 text-lg font-bold text-foreground">Istoricul transferurilor</h3>
            <div className="space-y-4">
                {transactions.length === 0 ? (
                    <p className="text-slate-500 text-sm">
                        Încă nu există transferuri în fond. Când o dorință este îndeplinită
                        extern și există donații anterioare, ele vor apărea aici.
                    </p>
                ) : (
                    transactions.map((tx) => {
                        const amount = formatCurrency(Number(tx.amount))
                        const sourceHref = tx.sourceLetter
                            ? `/scrisori/${tx.sourceLetter.slug || tx.sourceLetter.id}`
                            : null
                        const destHref = tx.destinationLetter
                            ? `/scrisori/${tx.destinationLetter.slug || tx.destinationLetter.id}`
                            : null

                        return (
                            <article
                                key={tx.id}
                                className="rounded-2xl border border-slate-200 bg-card p-4 sm:p-5 shadow-sm"
                            >
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                                    <p className="text-xl font-bold text-slate-900">
                                        {tx.direction === "IN" ? "+" : "−"}
                                        {amount}
                                    </p>
                                    <time className="text-xs sm:text-sm text-slate-500">
                                        {tx.createdAt.toLocaleDateString("ro-RO", {
                                            day: "numeric",
                                            month: "long",
                                            year: "numeric",
                                        })}
                                    </time>
                                </div>
                                <p className="mt-2 text-sm font-medium text-teal-800">
                                    {FUND_TX_LABELS[tx.type] || tx.type}
                                </p>
                                <p className="mt-2 text-sm sm:text-base text-slate-700 leading-relaxed">
                                    {tx.publicNote ||
                                        (tx.direction === "IN"
                                            ? `${amount} transferați în fond`
                                            : `${amount} alocați unei alte dorințe`)}
                                </p>
                                <div className="mt-3 flex flex-col gap-1 text-sm text-slate-500">
                                    {tx.sourceLetter && sourceHref ? (
                                        <p>
                                            Sursă:{" "}
                                            <Link
                                                href={sourceHref}
                                                className="text-teal-700 font-medium hover:underline"
                                            >
                                                Vezi dorința de origine
                                            </Link>
                                        </p>
                                    ) : null}
                                    {tx.destinationLetter && destHref ? (
                                        <p>
                                            Destinație:{" "}
                                            <Link
                                                href={destHref}
                                                className="text-teal-700 font-medium hover:underline"
                                            >
                                                Vezi dorința care a primit sprijin
                                            </Link>
                                        </p>
                                    ) : null}
                                </div>
                            </article>
                        )
                    })
                )}
            </div>
        </section>
    )
}

function StatCard({
    label,
    value,
    emphasize,
}: {
    label: string
    value: string
    emphasize?: boolean
}) {
    return (
        <div
            className={`min-w-0 rounded-xl border p-3 sm:p-4 ${
                emphasize
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground"
            }`}
        >
            <p
                className={`text-xs sm:text-sm font-semibold uppercase tracking-wide ${
                    emphasize ? "text-primary-foreground" : "text-slate-500"
                }`}
            >
                {label}
            </p>
            <p className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
        </div>
    )
}
