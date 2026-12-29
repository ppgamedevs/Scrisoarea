import test from "node:test"
import assert from "node:assert/strict"
import { startNgoPurchase, confirmNgoShipment, closeNgoLetter } from "../src/app/actions/ngo-fulfillment-actions"

test("unauthorized users cannot perform NGO fulfillment actions", async () => {
    const purchase = await startNgoPurchase("missing-letter")
    assert.equal(purchase.ok, false)
    if (!purchase.ok) assert.equal(purchase.error, "Neautorizat.")

    const form = new FormData()
    form.set("confirmShipment", "on")
    form.set("deliveryMethod", "COURIER")
    const shipment = await confirmNgoShipment("missing-letter", form)
    assert.equal(shipment.ok, false)
    if (!shipment.ok) assert.equal(shipment.error, "Neautorizat.")

    const closeForm = new FormData()
    closeForm.set("confirmClose", "on")
    const closed = await closeNgoLetter("missing-letter", closeForm)
    assert.equal(closed.ok, false)
    if (!closed.ok) assert.equal(closed.error, "Neautorizat.")
})
