import assert from "node:assert/strict"
import { copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { test } from "node:test"

// Always exercise a throwaway SQLite database, never whichever DB the caller uses.
const temp = mkdtempSync(join(tmpdir(), "letter-removal-test-"))
const schema = join(temp, "schema.prisma")
copyFileSync("prisma/schema.prisma", schema)
execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "db", "push", "--schema", schema, "--skip-generate"], {
    stdio: "pipe",
})
process.env.TURSO_DATABASE_URL = `file:${join(temp, "dev.db")}`
delete process.env.TURSO_AUTH_TOKEN

test("admin deletion checks the code and protection atomically, retaining payment and fulfillment history", async (t) => {
    const { default: prisma } = await import("../src/lib/prisma")
    const { getRemovableAdminLetterIds, removeUnencumberedAdminLetter } = await import("../src/lib/admin-letter-removal")
    const { publicWishlistWhere } = await import("../src/lib/letter-moderation")
    t.after(async () => {
        await prisma.$disconnect()
        rmSync(temp, { recursive: true, force: true })
    })

    const institution = await prisma.institution.create({ data: { name: "Fixture", county: "Ilfov", city: "Fixture" } })
    async function letter(code: string, data = {}) {
        return prisma.scrisoare.create({
            data: {
                publicCode: code, childFirstName: "Fixture", childLastName: "Test", childAge: 9,
                originalImgUrl: "/favicon.ico", wishList: "Obiect test", targetAmount: 100,
                moderationStatus: "approved", status: "ACTIV", institutionId: institution.id, ...data,
            },
        })
    }

    const clean = await letter("LUA-001")
    const pending = await letter("LUA-002")
    // Confirm list eligibility first, as a second tab or donor can change state before submission.
    assert.deepEqual(await getRemovableAdminLetterIds([clean.id, pending.id]), new Set([clean.id, pending.id]))

    const funded = await letter("LUA-003", { collectedAmount: 25 })
    const reserved = await letter("LUA-004")
    const proof = await letter("LUA-005")
    const ledger = await letter("LUA-006")
    const claim = await letter("LUA-007")
    const credit = await letter("LUA-008")
    const volunteer = await letter("LUA-009")
    const completed = await letter("LUA-010", { moderationStatus: "externally_fulfilled", status: "EXTERN_FULFILLED" })
    const update = await letter("LUA-011")

    const donation = await prisma.donation.create({
        data: { scrisoareId: pending.id, donorEmail: "fixture@example.test", amount: 25, status: "PENDING" },
    })
    await prisma.reservation.create({ data: { scrisoareId: reserved.id, amount: 25, expiresAt: new Date() } })
    await prisma.proofMedia.create({ data: { scrisoareId: proof.id, type: "IMAGE", url: "https://example.test/fixture" } })
    const fund = await prisma.fund.create({ data: { slug: "fixture-fund", name: "Fixture" } })
    await prisma.fundTransaction.create({
        data: { fundId: fund.id, sourceLetterId: ledger.id, type: "fixture", direction: "IN", amount: 25 },
    })
    await prisma.fulfillmentClaim.create({ data: { scrisoareId: claim.id, expiresAt: new Date(), status: "COMPLETED" } })
    await prisma.impactAttribution.create({ data: { scrisoareId: credit.id, displayName: "Fixture" } })
    await prisma.update.create({ data: { scrisoareId: update.id, title: "Fixture", body: "Fixture", type: "test" } })
    const owner = await prisma.volunteer.create({ data: { name: "Fixture Volunteer", email: "volunteer@example.test" } })
    const outreach = await prisma.volunteerOutreach.create({
        data: { volunteerId: owner.id, name: "Fixture", cui: "12345", county: "Ilfov", city: "Fixture",
            contactName: "Fixture", contactEmail: "partner@example.test" },
    })
    await prisma.volunteerLetterIntake.create({
        data: { scrisoareId: volunteer.id, outreachId: outreach.id, childAlias: "Fixture", childAge: 9,
            story: "Fixture", wishList: "Fixture", authorization: "Fixture", image: Uint8Array.from([1]) },
    })

    const protectedLetters = [pending, funded, reserved, proof, ledger, claim, credit, volunteer, completed, update]
    assert.deepEqual(await getRemovableAdminLetterIds([clean.id, ...protectedLetters.map(({ id }) => id)]), new Set([clean.id]))
    for (const { id, publicCode } of protectedLetters) {
        assert.deepEqual(await removeUnencumberedAdminLetter(id, publicCode, "fixture-admin"), { kind: "protected" }, publicCode)
        assert.ok(await prisma.scrisoare.findUnique({ where: { id } }))
    }
    assert.deepEqual(await removeUnencumberedAdminLetter(clean.id, "WRONG", "fixture-admin"), { kind: "confirmation" })
    assert.deepEqual(await removeUnencumberedAdminLetter(clean.id, clean.publicCode, "fixture-admin"),
        { kind: "deleted", slug: clean.slug, moderationStatus: "approved" })
    assert.equal(await prisma.scrisoare.findUnique({ where: { id: clean.id } }), null)
    assert.equal((await prisma.donation.findUnique({ where: { id: donation.id } }))?.scrisoareId, pending.id)
    assert.equal(await prisma.actionLog.count({ where: { actorId: "fixture-admin", targetId: clean.id, actionType: "HARD_DELETE" } }), 1)
    assert.equal(await prisma.actionLog.count({ where: { actorId: "fixture-admin" } }), 1)

    await prisma.scrisoare.update({ where: { id: completed.id }, data: { moderationStatus: "archived" } })
    assert.equal(await prisma.scrisoare.count({ where: { id: completed.id, ...publicWishlistWhere } }), 0)
    assert.ok(await prisma.scrisoare.findUnique({ where: { id: completed.id } }))
})
