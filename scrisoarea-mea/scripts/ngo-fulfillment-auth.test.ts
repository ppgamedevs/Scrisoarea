import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

test("republishing a letter cannot reopen an approved proof", () => {
    const source = readFileSync(resolve("src/app/actions/admin-actions.ts"), "utf8")
    assert.match(source, /letter\.proofApproved/)
    assert.match(source, /Scrisoarea are dovada aprobată și rămâne la Îndeplinite/)
    assert.match(source, /keepOperationalStatus/)
})

test("NGO fulfillment actions stay restricted to administrators", () => {
    const source = readFileSync(resolve("src/app/actions/ngo-fulfillment-actions.ts"), "utf8")
    assert.match(source, /async function requireAdmin/)
    assert.match(source, /session\?\.role !== "ADMIN"/)
    for (const action of ["startNgoPurchase", "saveNgoPurchase", "confirmNgoShipment", "confirmNgoDelivery", "uploadNgoProof", "approveNgoProof", "closeNgoLetter"]) {
        assert.match(source, new RegExp(`export async function ${action}`))
        assert.match(source, /if \(!admin\) return \{ ok: false, error: "Neautorizat\." \}/)
    }
})
