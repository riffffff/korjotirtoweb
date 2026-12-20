-- AlterTable
ALTER TABLE IF EXISTS "payment_proofs" ADD COLUMN IF NOT EXISTS "notified_at" TIMESTAMP(6);
