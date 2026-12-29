import prisma from "@/lib/prisma"
import {
    GENERAL_FUND_SLUG,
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
    return (
        <section id="fondul-pentru-alte-dorinte" aria-labelledby="transparency-fund-title" className="mt-8 scroll-mt-32 rounded-2xl border border-border bg-card p-4 sm:mt-12 sm:p-8">
            <h2 id="transparency-fund-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{GENERAL_FUND_NAME}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Cadoul solicitat are întotdeauna prioritate. După achiziție și dovada verificată a livrării, surplusul justificat este transferat în acest fond numai cu acordul donatorului. Fondul poate primi și donații neutilizate pentru dorințe îndeplinite extern, conform acordului donatorilor. Toate sumele sunt folosite exclusiv pentru alte nevoi verificate.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Fond disponibil" value={formatCurrency(balances.available)} emphasize />
                <StatCard label="Transferat în fond" value={formatCurrency(balances.totalIn)} />
                <StatCard label="Folosit pentru alte dorințe" value={formatCurrency(balances.totalOut)} />
                <StatCard label="Dorințe ajutate" value={String(balances.lettersHelped)} />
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
