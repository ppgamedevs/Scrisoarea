import { createClient } from "@libsql/client"
import { applyUniqueEmailIndex } from "./prepare-unique-email-on-vercel.mjs"

const url = process.env.TURSO_DATABASE_URL || "file:./prisma/dev.db"
const client = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN,
})

try {
    await applyUniqueEmailIndex(client)
} finally {
    client.close()
}
