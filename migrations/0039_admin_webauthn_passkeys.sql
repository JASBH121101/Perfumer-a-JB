-- MAISON JB — Admin Passkeys / WebAuthn credentials and short-lived challenges.
-- Additive only: existing owner credentials and admin sessions remain valid.

CREATE TABLE IF NOT EXISTS admin_webauthn_credentials (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  public_key_base64url TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0 CHECK (counter >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  device_type TEXT NOT NULL DEFAULT 'singleDevice',
  backed_up SMALLINT NOT NULL DEFAULT 0 CHECK (backed_up IN (0, 1)),
  origin TEXT NOT NULL,
  rp_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Mi dispositivo',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_webauthn_credentials_user_rp
  ON admin_webauthn_credentials(user_id, rp_id, origin);

CREATE TABLE IF NOT EXISTS admin_webauthn_challenges (
  challenge_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  session_token_hash TEXT,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication')),
  challenge TEXT NOT NULL,
  origin TEXT NOT NULL,
  rp_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_expiry
  ON admin_webauthn_challenges(expires_at);
CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_user
  ON admin_webauthn_challenges(user_id, purpose, used_at);
