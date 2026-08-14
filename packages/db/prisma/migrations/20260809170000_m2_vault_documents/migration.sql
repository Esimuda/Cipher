-- CreateExtension
-- pgvector is optional (roadmap). Skip so stock local Postgres works without Docker.
-- CREATE EXTENSION IF NOT EXISTS "vector";

-- Foundation tables (Milestone 0) + vault/auth/job fields (Milestones 2–3)

CREATE TABLE IF NOT EXISTS "users" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_subject_key" ON "users"("subject");

CREATE TABLE IF NOT EXISTS "models" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "tee_required" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "models_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "models_slug_key" ON "models"("slug");

CREATE TABLE IF NOT EXISTS "auth_nonces" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "address" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_nonces_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "auth_nonces_nonce_key" ON "auth_nonces"("nonce");
CREATE INDEX IF NOT EXISTS "auth_nonces_address_idx" ON "auth_nonces"("address");

CREATE TABLE IF NOT EXISTS "vaults" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "vaults_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "vaults_owner_id_idx" ON "vaults"("owner_id");

CREATE TABLE IF NOT EXISTS "documents" (
    "id" TEXT NOT NULL,
    "vault_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "blob_ref" TEXT NOT NULL,
    "commitment" TEXT NOT NULL,
    "iv_hex" TEXT NOT NULL,
    "salt_hex" TEXT NOT NULL,
    "wrapped_key_hex" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "documents_vault_id_idx" ON "documents"("vault_id");
CREATE INDEX IF NOT EXISTS "documents_commitment_idx" ON "documents"("commitment");

CREATE TABLE IF NOT EXISTS "jobs" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "model_id" TEXT NOT NULL,
    "document_id" TEXT,
    "command" TEXT NOT NULL DEFAULT 'summarize',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "input_commitment" TEXT,
    "output_commitment" TEXT,
    "instruction_id" TEXT,
    "result_json" TEXT,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "jobs_owner_id_idx" ON "jobs"("owner_id");
CREATE INDEX IF NOT EXISTS "jobs_status_idx" ON "jobs"("status");
CREATE INDEX IF NOT EXISTS "jobs_instruction_id_idx" ON "jobs"("instruction_id");

-- Additive columns when jobs already existed from an older schema
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "document_id" TEXT;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "command" TEXT NOT NULL DEFAULT 'summarize';
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "result_json" TEXT;
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "error_message" TEXT;

DO $$ BEGIN
  ALTER TABLE "auth_nonces" ADD CONSTRAINT "auth_nonces_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "vaults" ADD CONSTRAINT "vaults_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_vault_id_fkey" FOREIGN KEY ("vault_id") REFERENCES "vaults"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "jobs" ADD CONSTRAINT "jobs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "jobs" ADD CONSTRAINT "jobs_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "jobs" ADD CONSTRAINT "jobs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
