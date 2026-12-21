export const MONTHLY_AMOUNTS = [10, 25, 50] as const

export type MonthlyAmount = (typeof MONTHLY_AMOUNTS)[number]

export function isMonthlyAmount(value: number): value is MonthlyAmount {
    return (MONTHLY_AMOUNTS as readonly number[]).includes(value)
}

export const MIN_MONTHLY_BANI = 500
export const MAX_MONTHLY_BANI = 500_000
export const MONTHLY_AMOUNT_HELP = "Alege o sumă între 5 și 5.000 lei, cu cel mult două zecimale."

export function isMonthlyBani(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) &&
        value >= MIN_MONTHLY_BANI && value <= MAX_MONTHLY_BANI
}

export function parseMonthlyAmountBani(value: string) {
    const parts = /^(\d{1,4})(?:[,.](\d{1,2}))?$/.exec(value.trim())
    if (!parts) return null
    const bani = Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"))
    return isMonthlyBani(bani) ? bani : null
}
