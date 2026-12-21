import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import test from "node:test"

const manifest = JSON.parse(readFileSync(new URL("../.next/prerender-manifest.json", import.meta.url), "utf8"))

test("public information pages are generated without waiting for an account session", () => {
    for (const route of ["/cum-functioneaza", "/contact", "/siguranta", "/termeni"]) {
        assert.ok(Object.hasOwn(manifest.routes, route), `${route} must be served from a static artifact`)
    }
})

test("private, financial, and moderation-dependent pages are not prerendered for sharing", () => {
    for (const route of ["/", "/api/account-menu", "/profil", "/transparenta", "/scrisori", "/impact", "/despre", "/update-uri"]) {
        assert.ok(!Object.hasOwn(manifest.routes, route), `${route} must stay dynamic`)
    }
    assert.ok(!Object.keys(manifest.routes).some(route => route.startsWith("/scrisori/")))
})
