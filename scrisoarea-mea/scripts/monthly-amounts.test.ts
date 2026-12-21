import assert from "node:assert/strict"
import test from "node:test"
import { isMonthlyBani, parseMonthlyAmountBani } from "../src/lib/monthly-amounts"
import { monthlyCheckoutLine } from "../src/lib/monthly-checkout-line"

test("Romanian and decimal input parses directly to integer bani", () => {
    assert.equal(parseMonthlyAmountBani(" 12,45 "), 1245)
    assert.equal(parseMonthlyAmountBani("12.4"), 1240)
    assert.equal(parseMonthlyAmountBani("5"), 500)
    assert.equal(parseMonthlyAmountBani("5000,00"), 500_000)
    assert.equal(parseMonthlyAmountBani("3.141"), null)
    for (const raw of ["", "4,99", "5000.01", "-10", "+10", "1e2", "0x0A", "1.000,00", "12,3,4", "NaN", "Infinity"]) {
        assert.equal(parseMonthlyAmountBani(raw), null, raw)
    }
})

test("server-side amount validation rejects tampered and noninteger inputs", () => {
    for (const value of ["1200", NaN, Infinity, 499, 500001, 1500.2, null, {}, []]) {
        assert.equal(isMonthlyBani(value), false)
    }
    assert.equal(isMonthlyBani(1234), true)
})

test("presets use their current Checkout price IDs", async () => {
    assert.deepEqual(await monthlyCheckoutLine(2500, async (lei) => "price_" + lei, async () => {
        throw new Error("preset should not retrieve its product")
    }), { price: "price_25", quantity: 1 })
})

test("custom Checkout is monthly RON, exact bani, using the existing monthly product", async () => {
    const price = await monthlyCheckoutLine(1279, async (lei) => {
        assert.equal(lei, 10)
        return "price_current_monthly"
    }, async (id) => {
        assert.equal(id, "price_current_monthly")
        return "prod_existing_monthly"
    })
    assert.deepEqual(price, {
        price_data: {
            currency: "ron",
            product: "prod_existing_monthly",
            unit_amount: 1279,
            recurring: { interval: "month" },
        },
        quantity: 1,
    })
})

test("invalid amount fails before consulting Stripe", async () => {
    await assert.rejects(monthlyCheckoutLine(501.5, async () => {
        throw new Error("unexpected price lookup")
    }, async () => {
        throw new Error("unexpected product lookup")
    }), { message: "Invalid monthly amount" })
})
