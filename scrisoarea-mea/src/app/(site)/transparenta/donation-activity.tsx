import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatReportedDonationAmount } from "@/lib/utils"
import type { listPublicTransactions } from "@/lib/live-donations"

const recordingDate = new Intl.DateTimeFormat("ro-RO", {
    timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", year: "numeric",
})

export function DonationActivity({ rows }: { rows: Awaited<ReturnType<typeof listPublicTransactions>> }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Înregistrată la</TableHead>
                    <TableHead>Tip donație</TableHead>
                    <TableHead className="text-right">Sumă brută</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((entry, index) => (
                    <TableRow key={index}>
                        <TableCell>{entry.recordedAt ? recordingDate.format(entry.recordedAt) : "—"}</TableCell>
                        <TableCell>{entry.kind === "gift" ? "Pentru o scrisoare" : "Fără scrisoare asociată"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatReportedDonationAmount(entry.amount)}</TableCell>
                    </TableRow>
                ))}
                {!rows.length && (
                    <TableRow><TableCell colSpan={3}>Nu sunt donații unice confirmate de afișat.</TableCell></TableRow>
                )}
            </TableBody>
        </Table>
    )
}
