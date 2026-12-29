import { pathToFileURL } from "node:url"
import { createClient } from "@libsql/client"

async function columnExists(client, table, column) {
    const result = await client.execute(`PRAGMA table_info("${table}")`)
    return result.rows.some((row) => String(row.name) === column)
}

export async function applyNgoFulfillmentSchema(client) {
    if (!(await columnExists(client, "Scrisoare", "fundedAt"))) {
        await client.execute(`ALTER TABLE "Scrisoare" ADD COLUMN "fundedAt" DATETIME`)
    }

    await client.execute(`
        CREATE TABLE IF NOT EXISTS "LetterNgoFulfillment" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "scrisoareId" TEXT NOT NULL,
            "purchaseCost" DECIMAL,
            "purchaseDate" DATETIME,
            "purchaseNotes" TEXT,
            "invoiceUrl" TEXT,
            "shippedAt" DATETIME,
            "deliveryMethod" TEXT,
            "courierName" TEXT,
            "awbNumber" TEXT,
            "shipmentNotes" TEXT,
            "shippedById" TEXT,
            "deliveredAt" DATETIME,
            "deliveryNotes" TEXT,
            "deliveredById" TEXT,
            "closedAt" DATETIME,
            "closedById" TEXT,
            "awaitingProof" BOOLEAN NOT NULL DEFAULT false,
            "shipmentNotifiedAt" DATETIME,
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "updatedAt" DATETIME NOT NULL,
            CONSTRAINT "LetterNgoFulfillment_scrisoareId_fkey"
              FOREIGN KEY ("scrisoareId") REFERENCES "Scrisoare" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
    `)
    await client.execute(`CREATE UNIQUE INDEX IF NOT EXISTS "LetterNgoFulfillment_scrisoareId_key" ON "LetterNgoFulfillment"("scrisoareId")`)
    console.log("NGO fulfillment schema verified.")
}

async function main() {
    if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production") return
    if (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "main") {
        throw new Error("NGO_FULFILLMENT_WRONG_PRODUCTION_BRANCH")
    }
    const url = process.env.TURSO_DATABASE_URL
    if (!url || !/^libsql:\/\/|^https:\/\//.test(url) || !process.env.TURSO_AUTH_TOKEN) {
        throw new Error("NGO_FULFILLMENT_PRODUCTION_DB_UNCONFIGURED")
    }
    const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
    try {
        await applyNgoFulfillmentSchema(client)
    } finally {
        client.close()
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((error) => {
        const code = error instanceof Error ? error.message : "NGO_FULFILLMENT_SCHEMA_FAILED"
        console.error(code)
        process.exit(1)
    })
}
