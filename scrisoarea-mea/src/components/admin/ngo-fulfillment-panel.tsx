import { FundedLetterCard, type FundedLetterCardData } from "@/components/admin/funded-letter-card"

export function NgoFulfillmentPanel({ letter }: { letter: FundedLetterCardData }) {
    return <FundedLetterCard data={letter} />
}
