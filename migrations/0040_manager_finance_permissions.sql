-- MAISON JB — align persisted manager finance permissions with the reviewed role matrix.
-- Idempotent additive correction. No user assignments or owner privileges are changed.

UPDATE admin_roles
SET permissions_json = (
  SELECT jsonb_agg(permission ORDER BY permission)
  FROM (
    SELECT DISTINCT item.permission
    FROM jsonb_array_elements_text(
      admin_roles.permissions_json || '["finance.read", "finance.write"]'::jsonb
    ) AS item(permission)
  ) AS merged_permissions
),
updated_at = NOW()
WHERE role_key = 'manager';
