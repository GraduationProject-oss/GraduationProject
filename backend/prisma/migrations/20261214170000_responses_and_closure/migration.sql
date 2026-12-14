-- BE-08 / DEC-14: a withdrawn offer keeps its row (history and metrics) with its own state and time.
ALTER TYPE "ResponseStatus" ADD VALUE IF NOT EXISTS 'WITHDRAWN';
ALTER TABLE "pharmacy_responses" ADD COLUMN "withdrawn_at" TIMESTAMPTZ;
CREATE INDEX "pharmacy_responses_pharmacy_id_responded_at_idx" ON "pharmacy_responses"("pharmacy_id", "responded_at");

-- BE-10: the optional reason sent with a cancellation (DEC-16) and the server time a request expired (T4, T7, T10).
ALTER TABLE "drug_requests" ADD COLUMN "cancellation_reason" VARCHAR(500);
ALTER TABLE "drug_requests" ADD COLUMN "expired_at" TIMESTAMPTZ;
CREATE INDEX "drug_requests_status_created_at_idx" ON "drug_requests"("status", "created_at");

-- Terminal timestamps follow the state: at most one of completed, cancelled or expired is set.
ALTER TABLE "drug_requests" ADD CONSTRAINT "drug_requests_single_terminal_check" CHECK (
  (("completed_at" IS NOT NULL)::int + ("cancelled_at" IS NOT NULL)::int + ("expired_at" IS NOT NULL)::int) <= 1
);
