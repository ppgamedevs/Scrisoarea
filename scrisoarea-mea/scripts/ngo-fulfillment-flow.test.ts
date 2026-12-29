import test from "node:test"
import assert from "node:assert/strict"
import { PrismaClient } from "@prisma/client"
import { PrismaLibSQL } from "@prisma/adapter-libsql"
import {
    DONATION_BLOCKED_STATUSES,
    isNgoQueueLetter,
    publicFulfillmentLabel,
} from "../src/lib/ngo-fulfillment"

const prisma = new PrismaClient({
    adapter: new PrismaLibSQL({ url: "file:./prisma/dev.db" }),
})

async function createLetter(institutionId: string, suffix: string, collected: number, status = "ACTIV") {
    return prisma.scrisoare.create({
        data: {
            publicCode: `NGO-TEST-${suffix}-${Date.now()}`,
            slug: `ngo-test-${suffix}-${Date.now()}`,
            childFirstName: "Test",
            childAge: 8,
            childLastName: "Copil",
            originalImgUrl: "https://placehold.co/400x300",
            wishList: "Ghiozdan",
            targetAmount: 100,
            approvedTargetAmount: 100,
            collectedAmount: collected,
            status,
            moderationStatus: "approved",
            institutionId,
            fundedAt: collected >= 100 ? new Date() : null,
        },
    })
}

test("local NGO fulfillment flow covers funding, shipment skip, close without proof, and donation block", async () => {
    const institution = await prisma.institution.findFirst({ where: { verified: true, disabledAt: null } })
    assert.ok(institution, "Need a verified local institution")

    const single = await createLetter(institution.id, "single", 100, "FINANTAT")
    const multi = await createLetter(institution.id, "multi", 100, "FINANTAT")
    const over = await createLetter(institution.id, "over", 140, "FINANTAT")
    const existing = await createLetter(institution.id, "existing", 100, "ACTIV")
    const ids = [single.id, multi.id, over.id, existing.id]

    try {
        await prisma.donation.createMany({
            data: [
                { scrisoareId: single.id, amount: 100, donorEmail: "one@example.test", donorName: "Unu", status: "SUCCEEDED" },
                { scrisoareId: multi.id, amount: 40, donorEmail: "a@example.test", donorName: "A", status: "SUCCEEDED" },
                { scrisoareId: multi.id, amount: 60, donorEmail: "b@example.test", donorName: "B", status: "SUCCEEDED" },
                { scrisoareId: over.id, amount: 140, donorEmail: "over@example.test", donorName: "Over", status: "SUCCEEDED" },
                { scrisoareId: existing.id, amount: 100, donorEmail: "old@example.test", donorName: "Old", status: "SUCCEEDED" },
            ],
        })

        for (const id of ids) {
            const letter = await prisma.scrisoare.findUniqueOrThrow({
                where: { id },
                include: { fulfillmentClaims: { select: { status: true } }, ngoFulfillment: true },
            })
            assert.equal(isNgoQueueLetter(letter), true)
        }

        await prisma.scrisoare.update({ where: { id: single.id }, data: { status: "IN_ACHIZITIE" } })
        await prisma.letterNgoFulfillment.create({
            data: { scrisoareId: single.id, purchaseCost: 80, purchaseDate: new Date() },
        })
        await prisma.scrisoare.update({ where: { id: single.id }, data: { status: "EXPEDIATA" } })
        await prisma.letterNgoFulfillment.update({
            where: { scrisoareId: single.id },
            data: { shippedAt: new Date(), deliveryMethod: "COURIER", shippedById: "admin-test" },
        })

        await prisma.scrisoare.update({ where: { id: multi.id }, data: { status: "EXPEDIATA" } })
        await prisma.letterNgoFulfillment.create({
            data: { scrisoareId: multi.id, shippedAt: new Date(), deliveryMethod: "HAND", shippedById: "admin-test" },
        })

        const shipped = await prisma.scrisoare.findUniqueOrThrow({ where: { id: single.id } })
        assert.equal((DONATION_BLOCKED_STATUSES as readonly string[]).includes(shipped.status), true)
        assert.equal(publicFulfillmentLabel(shipped), "Cadou expediat")

        await prisma.scrisoare.update({ where: { id: single.id }, data: { status: "LIVRAT" } })
        await prisma.scrisoare.update({
            where: { id: single.id },
            data: { status: "INCHIS", proofApproved: false, moderationStatus: "approved" },
        })
        await prisma.letterNgoFulfillment.update({
            where: { scrisoareId: single.id },
            data: { deliveredAt: new Date(), closedAt: new Date(), awaitingProof: true },
        })

        const awaiting = await prisma.scrisoare.findUniqueOrThrow({
            where: { id: single.id },
            include: { fulfillmentClaims: { select: { status: true } }, ngoFulfillment: true },
        })
        assert.equal(isNgoQueueLetter(awaiting), true)
        assert.equal(publicFulfillmentLabel(awaiting), "Cadou livrat")
        assert.equal(awaiting.proofApproved, false)
        assert.equal(awaiting.moderationStatus, "approved")

        await prisma.proofMedia.create({
            data: { scrisoareId: single.id, url: "/uploads/ngo-test.jpg", type: "PHOTO", moderationStatus: "APPROVED" },
        })
        await prisma.scrisoare.update({
            where: { id: single.id },
            data: { proofApproved: true, status: "INCHIS", moderationStatus: "fulfilled" },
        })
        await prisma.letterNgoFulfillment.update({
            where: { scrisoareId: single.id },
            data: { awaitingProof: false },
        })
        const closed = await prisma.scrisoare.findUniqueOrThrow({
            where: { id: single.id },
            include: { fulfillmentClaims: { select: { status: true } }, ngoFulfillment: true },
        })
        assert.equal(isNgoQueueLetter(closed), false)
        assert.equal(publicFulfillmentLabel(closed), "Dorință îndeplinită")
        const donations = await prisma.donation.count({ where: { scrisoareId: single.id, status: "SUCCEEDED" } })
        assert.equal(donations, 1)
    } finally {
        await prisma.proofMedia.deleteMany({ where: { scrisoareId: { in: ids } } })
        await prisma.letterNgoFulfillment.deleteMany({ where: { scrisoareId: { in: ids } } })
        await prisma.donation.deleteMany({ where: { scrisoareId: { in: ids } } })
        await prisma.actionLog.deleteMany({ where: { targetId: { in: ids } } })
        await prisma.scrisoare.deleteMany({ where: { id: { in: ids } } })
        await prisma.$disconnect()
    }
})
