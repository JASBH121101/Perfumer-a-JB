-- Admin WebAuthn passkeys.
-- Stores public credentials only. Biometric templates and private keys stay on authenticators.
-- Challenges are one-time, short-lived, and origin/RP-bound.

CREATE TABLE IF NOT EXISTS admin_webauthn_users (
  user_id TEXT PRIMARY KEY REFERENCES admin_users(id) ON DELETE CASCADE,
  user_handle TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_passkeys (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  public_key BYTEA NOT NULL,
  signature_counter BIGINT NOT NULL DEFAULT 0 CHECK (signature_counter >= 0),
  transports JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(transports) = 'array'),
  device_type TEXT NOT NULL CHECK (device_type IN ('singleDevice', 'multiDevice')),
  backed_up BOOLEAN NOT NULL DEFAULT FALSE,
  display_name TEXT NOT NULL
    CHECK (length(btrim(display_name)) BETWEEN 2 AND 80),
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_passkeys_user_active
  ON admin_passkeys(user_id, created_at DESC)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS admin_webauthn_challenges (
  challenge_id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  ceremony TEXT NOT NULL CHECK (ceremony IN ('registration', 'authentication')),
  user_id TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
  origin TEXT NOT NULL,
  rp_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_expiry
  ON admin_webauthn_challenges(expires_at)
  WHERE consumed_at IS NULL;
