-- P4: job idempotency key (unique per owner when set)
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "jobs_owner_id_idempotency_key_key"
  ON "jobs"("owner_id", "idempotency_key");
