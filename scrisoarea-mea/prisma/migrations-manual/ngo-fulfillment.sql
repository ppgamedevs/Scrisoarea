-- Additive NGO fulfillment fields. Safe to re-run on Turso/SQLite.
ALTER TABLE "Scrisoare" ADD COLUMN "fundedAt" DATETIME;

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
);

CREATE UNIQUE INDEX IF NOT EXISTS "LetterNgoFulfillment_scrisoareId_key" ON "LetterNgoFulfillment"("scrisoareId");
