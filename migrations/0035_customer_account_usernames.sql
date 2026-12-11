-- MAISON JB — customer account username login.
-- Backfills deterministic usernames for existing accounts without altering email or password hashes.
-- Versioned migration only: validate on an isolated Neon branch before production application.

ALTER TABLE customer_accounts
  ADD COLUMN IF NOT EXISTS username TEXT;

WITH normalized AS (
  SELECT
    id,
    COALESCE(
      NULLIF(
        trim(both '._-' FROM left(
          regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9]+', '_', 'g'),
          24
        )),
        ''
      ),
      'cliente'
    ) AS raw_base,
    created_at
  FROM customer_accounts
),
bases AS (
  SELECT
    id,
    CASE WHEN char_length(raw_base) < 3 THEN 'cliente' ELSE raw_base END AS username_base,
    created_at
  FROM normalized
),
ranked AS (
  SELECT
    id,
    username_base,
    row_number() OVER (PARTITION BY username_base ORDER BY created_at, id) AS duplicate_number
  FROM bases
)
UPDATE customer_accounts AS account
SET username = CASE
  WHEN ranked.duplicate_number = 1 THEN ranked.username_base
  ELSE left(ranked.username_base, 31 - char_length('_' || ranked.duplicate_number::text))
       || '_' || ranked.duplicate_number::text
END
FROM ranked
WHERE account.id = ranked.id
  AND (account.username IS NULL OR btrim(account.username) = '');

ALTER TABLE customer_accounts
  ALTER COLUMN username SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'customer_accounts_username_normalized'
      AND conrelid = 'customer_accounts'::regclass
  ) THEN
    ALTER TABLE customer_accounts
      ADD CONSTRAINT customer_accounts_username_normalized
      CHECK (username = lower(btrim(username)));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'customer_accounts_username_format'
      AND conrelid = 'customer_accounts'::regclass
  ) THEN
    ALTER TABLE customer_accounts
      ADD CONSTRAINT customer_accounts_username_format
      CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$');
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_username
  ON customer_accounts (username);
