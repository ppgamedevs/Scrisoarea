import assert from "node:assert/strict"
import test from "node:test"
import { giftAction, giftCategory } from "../src/lib/landing-letter-labels"

test("landing labels reflect actual requested items without exposing internal enums", () => {
    assert.equal(giftCategory({ category: "ALTCEVA", wishList: "O păpușă și o rochiță." }), "Păpușă & Hăinuțe")
    assert.equal(giftCategory({ category: "ALTCEVA", wishList: "Căști", items: "Hanorac verde" }), "Căști & Haine")
    assert.equal(giftCategory({ category: "JUCARII", wishList: "Cuburi" }), "Jucării")
    assert.equal(giftCategory({ category: "ALTCEVA", wishList: "Altele" }), "Dorință verificată")
})

test("action uses an agreed genitive or the unmodified public first name", () => {
    assert.equal(giftAction("Adela"), "Împlinește dorința Adelei")
    assert.equal(giftAction("Alex"), "Împlinește dorința lui Alex")
    assert.equal(giftAction("Daria-Maria"), "Împlinește dorința: Daria-Maria")
})
