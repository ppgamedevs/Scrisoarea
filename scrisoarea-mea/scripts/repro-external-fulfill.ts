/** Read-only diagnostic. Never recreate fund transfers from a collected balance. */
import prisma from "../src/lib/prisma"

async function main() {
    if (process.argv.includes("--apply")) throw new Error("Modificările sunt dezactivate. Folosește decontul verificat din admin.")
    const letterId = process.argv[2]
    if (!letterId) throw new Error("Utilizare: npx tsx scripts/repro-external-fulfill.ts <letterId>")
    const letter = await prisma.scrisoare.findUnique({ where: { id: letterId }, select: { id: true, status: true, moderationStatus: true, collectedAmount: true, proofApproved: true, externallyFulfilledAt: true } })
    const entries = await prisma.fundTransaction.findMany({ where: { sourceLetterId: letterId }, select: { amount: true, direction: true, type: true } })
    console.log({ letter, entries })
}
main().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => prisma.$disconnect())
