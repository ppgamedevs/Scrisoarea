import { requireAdmin } from "@/lib/auth"
import { formatReportedDonationAmount } from "@/lib/utils"
import { listAdminOneTimeTransactions } from "@/lib/live-donations"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

export default async function TransactionsLedgerPage() {
    await requireAdmin()
    const transactions = await listAdminOneTimeTransactions()

    return (
        <main className="min-h-screen bg-slate-50 py-6 text-slate-900 md:py-20">
            <div className="container mx-auto max-w-5xl px-4 md:px-6">
                <div className="mb-4 flex flex-col gap-2 md:mb-10 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Registru Tranzacții</h1>
                        <p className="text-slate-500">Ultimele 100 de donații unice confirmate, în sume brute. Plățile lunare nu sunt estimate.</p>
                    </div>
                    <Link href="/transparenta" className="text-sm font-medium hover:underline">Inapoi la statistici</Link>
                </div>

                <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                            <tr>
                                <th className="p-4 font-medium">ID Tranzacție</th>
                                <th className="p-4 font-medium">Dată</th>
                                <th className="p-4 font-medium text-right">Sumă</th>
                                <th className="p-4 font-medium">Destinație (Scrisoare)</th>
                                <th className="p-4 font-medium">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {transactions.map(tx => (
                                <tr key={tx.id} className="hover:bg-slate-50">
                                    <td className="p-4 font-mono text-xs text-slate-400">
                                        {tx.id.substring(0, 8)}...
                                    </td>
                                    <td className="p-4">
                                        {tx.recordedAt?.toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) ?? '—'}
                                    </td>
                                    <td className="p-4 text-right font-medium">
                                        {formatReportedDonationAmount(tx.amount)}
                                    </td>
                                    <td className="p-4">
                                        {tx.letterId ? (
                                            <Link href={`/admin/scrisori/${tx.letterId}`} className="text-blue-600 hover:underline">
                                                {tx.letterName} ({tx.letterCode})
                                            </Link>
                                        ) : (
                                            <span className="text-slate-400">Fără scrisoare asociată</span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Reușit</Badge>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    )
}
