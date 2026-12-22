import { prisma } from "@/lib/prisma"

export function normalizeEmail(email: string) {
    return email.trim().toLowerCase()
}

export async function findUserByNormalizedEmail(email: string) {
    const normalized = normalizeEmail(email)
    if (!normalized) return null

    const rows = await prisma.$queryRaw<Array<{ id: string; email: string }>>`
        SELECT id, email FROM "user" WHERE lower(trim(email)) = ${normalized} LIMIT 1
    `
    return rows[0] ?? null
}

export async function emailAlreadyRegistered(email: string) {
    return Boolean(await findUserByNormalizedEmail(email))
}
