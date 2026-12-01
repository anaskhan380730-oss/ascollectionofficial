ALTER TABLE "StoreSettings"
  ADD COLUMN "bankTransferEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "bankName" TEXT NOT NULL DEFAULT 'Faysal Bank',
  ADD COLUMN "bankAccountTitle" TEXT NOT NULL DEFAULT 'Muhammad Anas',
  ADD COLUMN "bankIban" TEXT NOT NULL DEFAULT 'PK49FAYS3504704000005507';

ALTER TABLE "Order"
  ADD COLUMN "advanceAmount" INTEGER,
  ADD COLUMN "paymentExpiresAt" TIMESTAMP(3),
  ADD COLUMN "proofUploadTokenHash" TEXT,
  ADD COLUMN "bankNameSnapshot" TEXT,
  ADD COLUMN "bankAccountTitleSnapshot" TEXT,
  ADD COLUMN "bankIbanSnapshot" TEXT;

CREATE UNIQUE INDEX "Order_proofUploadTokenHash_key" ON "Order"("proofUploadTokenHash");
CREATE INDEX "Order_paymentMethod_status_paymentExpiresAt_idx" ON "Order"("paymentMethod", "status", "paymentExpiresAt");

CREATE TABLE "BankTransferProof" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "transactionReference" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "fileBytes" BYTEA NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BankTransferProof_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankTransferProof_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "BankTransferProof_orderId_key" ON "BankTransferProof"("orderId");
CREATE INDEX "BankTransferProof_status_submittedAt_idx" ON "BankTransferProof"("status", "submittedAt");
