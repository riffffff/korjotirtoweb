-- CreateIndex
CREATE INDEX IF NOT EXISTS "meter_readings_period_idx" ON "meter_readings"("period");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bills_payment_status_idx" ON "bills"("payment_status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bill_items_bill_id_idx" ON "bill_items"("bill_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "payments_customer_id_idx" ON "payments"("customer_id");
