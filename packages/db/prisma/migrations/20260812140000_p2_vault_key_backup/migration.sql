-- P2: durable vault-key backup columns (opaque ciphertext only)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vault_key_wrapped_hex" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vault_key_iv_hex" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vault_key_salt_hex" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vault_key_version" INTEGER NOT NULL DEFAULT 0;
