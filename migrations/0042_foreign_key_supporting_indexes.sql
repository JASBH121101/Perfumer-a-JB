-- Supporting indexes for two existing foreign-key columns that are queried by user.
-- The other FK findings from the static audit already have UNIQUE/PRIMARY KEY indexes.
-- Additive only: no rows are changed and this migration is not applied automatically.
BEGIN;

CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_user_id
  ON admin_webauthn_challenges(user_id);

CREATE INDEX IF NOT EXISTS idx_bank_transactions_actor_user_id
  ON bank_transactions(actor_user_id);

COMMIT;
