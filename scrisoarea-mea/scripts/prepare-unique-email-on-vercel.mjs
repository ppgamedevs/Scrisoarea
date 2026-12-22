import { pathToFileURL } from "node:url"
import { createClient } from "@libsql/client"

export async function applyUniqueEmailIndex(client) {
    const duplicates = await client.execute(`
        SELECT lower(trim(email)) AS email, COUNT(*) AS n
        FROM "user"
        GROUP BY lower(trim(email))
        HAVING COUNT(*) > 1
    `)
    if (duplicates.rows.length > 0) throw new Error("UNIQUE_EMAIL_DUPLICATES_PRESENT")

    await client.execute(`UPDATE "user" SET email = lower(trim(email)) WHERE email != lower(trim(email))`)
    await client.execute(`CREATE UNIQUE INDEX IF NOT EXISTS "user_email_lower_key" ON "user"(lower(email))`)

    const indexes = await client.execute(`SELECT name FROM sqlite_master WHERE type='index' AND name='user_email_lower_key'`)
    if (!indexes.rows.length) throw new Error("UNIQUE_EMAIL_INDEX_MISSING")
    console.log("Unique email index verified.")
}

async function main() {
    if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") return
    if (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "main") {
        throw new Error("UNIQUE_EMAIL_WRONG_PRODUCTION_BRANCH")
    }
    const url = process.env.TURSO_DATABASE_URL
    if (!url || !/^libsql:\/\/|^https:\/\//.test(url) || !process.env.TURSO_AUTH_TOKEN) {
        throw new Error("UNIQUE_EMAIL_PRODUCTION_DB_UNCONFIGURED")
    }
    const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
    try {
        await applyUniqueEmailIndex(client)
    } finally {
        client.close()
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        const code =
            error instanceof Error && /^UNIQUE_EMAIL_[A-Z_]+$/.test(error.message)
                ? error.message
                : "UNIQUE_EMAIL_MIGRATION_FAILED"
        console.error(code)
        process.exitCode = 1
    })
}
