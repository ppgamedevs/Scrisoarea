import type Stripe from "stripe"
import { isMonthlyAmount, isMonthlyBani, MONTHLY_AMOUNTS, type MonthlyAmount } from "./monthly-amounts"

export async function monthlyCheckoutLine(
    bani: number,
    getPresetPrice: (amount: MonthlyAmount) => Promise<string>,
    getPresetProduct: (priceId: string) => Promise<string>,
): Promise<Stripe.Checkout.SessionCreateParams.LineItem> {
    if (!isMonthlyBani(bani)) throw new Error("Invalid monthly amount")
    const lei = bani / 100
    if (isMonthlyAmount(lei)) return { price: await getPresetPrice(lei), quantity: 1 }

    const product = await getPresetProduct(await getPresetPrice(MONTHLY_AMOUNTS[0]))
    return {
        price_data: {
            currency: "ron",
            product,
            unit_amount: bani,
            recurring: { interval: "month" },
        },
        quantity: 1,
    }
}
