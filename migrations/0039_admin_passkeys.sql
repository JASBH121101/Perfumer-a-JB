-- MAISON JB — Owner/admin passkeys (WebAuthn)
-- Additive compatibility migration for the legacy credential schema.
-- Public keys and metadata are stored; biometric templates and private keys remain on the device.

-- The production table may already exist from the legacy schema. IF NOT EXISTS keeps
-- that table and its data untouched; a clean installation gets the same legacy columns.
CREATE TABLE IF NOT EXISTS admin_passkey_credentials (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  sign_count BIGINT NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  device_type TEXT,
  backed_up SMALLINT NOT NULL DEFAULT 0 CHECK (backed_up IN (0, 1)),
  credential_name TEXT NOT NULL DEFAULT 'Dispositivo sin nombre',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

-- Evolve the pre-existing table in place; never replace it or drop existing columns/data.
ALTER TABLE admin_passkey_credentials
  ADD COLUMN IF NOT EXISTS rp_id TEXT;

-- Legacy rows predate RP binding. Existing production table was verified empty before
-- preparing this migration; if any legacy record exists, bind it to the current Pages RP.
UPDATE admin_passkey_credentials
SET rp_id = 'perfumeria-jb.pages.dev'
WHERE rp_id IS NULL;

ALTER TABLE admin_passkey_credentials
  ALTER COLUMN rp_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_user_created
  ON admin_passkey_credentials(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_rp
  ON admin_passkey_credentials(rp_id, credential_id);

CREATE TABLE IF NOT EXISTS admin_passkey_challenges (
  challenge_hash TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication')),
  user_id TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
  rp_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_passkey_challenges_expiry
  ON admin_passkey_challenges(expires_at);
