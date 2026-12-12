/**
 * Append-only bank account ledger. The account's opening balance is retained for
 * compatibility; all subsequent activity is represented by immutable movements.
 */
function safeMinor(value) {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount < 0) throw new TypeError("El importe en centavos no es válido");
  return amount;
}

function mapAccount(row) {
  if (!row) return null;
  const minorUnit = Number(row.minor_unit ?? 2);
  const balanceMinor = Number(row.opening_balance_minor ?? 0) + Number(row.movement_balance_minor ?? 0);
  return {
    id: String(row.id),
    bankName: String(row.bank_name),
    holderName: String(row.account_holder),
    accountLabel: String(row.account_label ?? ""),
    currency: String(row.currency_code),
    currencyName: String(row.currency_name ?? row.currency_code),
    minorUnit,
    notes: "",
    isActive: row.is_active === true || row.is_active === 1 || row.is_active === "1",
    balanceMinor,
    balance: balanceMinor / (10 ** minorUnit),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMovement(row) {
  if (!row) return null;
  const amountMinor = Number(row.amount_minor);
  const minorUnit = Number(row.minor_unit ?? 2);
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    bankName: String(row.bank_name ?? ""),
    accountLabel: String(row.account_label ?? ""),
    direction: String(row.direction),
    movementType: String(row.movement_type),
    amountMinor,
    amount: amountMinor / (10 ** minorUnit),
    currency: String(row.currency_code),
    referenceType: row.reference_type == null ? null : String(row.reference_type),
    referenceId: row.reference_id == null ? null : String(row.reference_id),
    transferGroupId: row.transfer_group_id == null ? null : String(row.transfer_group_id),
    description: String(row.description ?? ""),
    createdAt: row.created_at,
  };
}

const ACCOUNT_SELECT = `
  SELECT a.id, a.bank_name, a.account_holder, a.account_label, a.currency_code,
         c.name AS currency_name, c.minor_unit, a.is_active, a.opening_balance_minor,
         a.created_at, a.updated_at,
         COALESCE(SUM(CASE WHEN m.direction = 'inflow' THEN m.amount_minor
                           ELSE -m.amount_minor END), 0)::bigint AS movement_balance_minor
  FROM bank_accounts a
  JOIN currencies c ON c.code = a.currency_code
  LEFT JOIN bank_account_movements m ON m.account_id = a.id
`;

export async function listBankAccounts({ includeArchived = false } = {}) {
  const rows = await this.queryAll(`
    ${ACCOUNT_SELECT}
    ${includeArchived ? "" : "WHERE a.is_active = TRUE"}
    GROUP BY a.id, c.name, c.minor_unit
    ORDER BY a.is_active DESC, lower(a.bank_name), lower(a.account_label), a.id
  `);
  return rows.map(mapAccount);
}

export async function saveBankAccount(input) {
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  if (input.isNew === true) {
    const result = await this.queryFirst(`
      WITH created AS (
        INSERT INTO bank_accounts
          (id, bank_name, account_holder, account_label, account_number_last4,
           currency_code, opening_balance_minor, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, '', ?, 0, TRUE, ?, ?)
        RETURNING id, currency_code
      ),
      opening AS (
        INSERT INTO bank_account_movements
          (id, account_id, direction, movement_type, amount_minor, currency_code,
           description, reference_type, reference_id, actor_id, created_at)
        SELECT ?, created.id, 'inflow', 'opening_balance', ?, created.currency_code,
               ?, 'opening_balance', created.id, ?, ?
        FROM created WHERE ? > 0
        RETURNING id
      )
      SELECT id FROM created
    `, [
      input.id, input.bankName, input.holderName, input.accountLabel,
      input.currency, now, now, input.openingMovementId, safeMinor(input.openingBalanceMinor),
      input.openingNotes || "Saldo inicial", input.createdBy ?? null, now,
      safeMinor(input.openingBalanceMinor),
    ]);
    if (!result?.id) return null;
  } else {
    const result = await this.queryFirst(`
      UPDATE bank_accounts
      SET bank_name = ?, account_holder = ?, account_label = ?,
          is_active = ?, updated_at = ?
      WHERE id = ?
      RETURNING id
    `, [
      input.bankName, input.holderName, input.accountLabel,
      input.isActive !== false, now, input.id,
    ]);
    if (!result?.id) return null;
  }
  return (await listBankAccounts.call(this, { includeArchived: true })).find(row => row.id === input.id) ?? null;
}

export async function getBankAccount(accountId) {
  const accounts = await listBankAccounts.call(this, { includeArchived: true });
  return accounts.find(account => account.id === String(accountId)) ?? null;
}

export async function createBankMovement(input) {
  const movementType = input.movementType === "bank_fee" ? "withdrawal" : "adjustment";
  const result = await this.queryFirst(`
    INSERT INTO bank_account_movements
      (id, account_id, direction, movement_type, amount_minor, currency_code,
       description, reference_type, reference_id, actor_id, created_at)
    SELECT ?, a.id, ?, ?, ?, a.currency_code, ?, 'manual', ?, ?, ?
    FROM bank_accounts a
    WHERE a.id = ? AND a.is_active = TRUE
    RETURNING id
  `, [
    input.id, input.direction, movementType, safeMinor(input.amountMinor),
    input.notes, input.id, input.createdBy ?? null, input.createdAt, input.accountId,
  ]);
  if (!result?.id) return null;
  return (await listBankMovements.call(this, { accountId: input.accountId, limit: 10 }))
    .find(row => row.id === input.id) ?? null;
}

export async function listBankMovements({ accountId = null, limit = 100 } = {}) {
  const values = [];
  let where = "";
  if (accountId) {
    where = "WHERE m.account_id = ?";
    values.push(String(accountId));
  }
  values.push(Math.max(1, Math.min(300, Number(limit) || 100)));
  const rows = await this.queryAll(`
    SELECT m.*, a.bank_name, a.account_label, c.minor_unit
    FROM bank_account_movements m
    JOIN bank_accounts a ON a.id = m.account_id
    JOIN currencies c ON c.code = m.currency_code
    ${where}
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT ?
  `, values);
  return rows.map(mapMovement);
}

export async function transferBankFunds(input) {
  const result = await this.queryFirst(`
    WITH pair AS (
      SELECT source.id AS source_id, destination.id AS destination_id,
             source.currency_code
      FROM bank_accounts source
      JOIN bank_accounts destination ON destination.id = ?
      WHERE source.id = ? AND source.id <> destination.id
        AND source.currency_code = destination.currency_code
        AND source.is_active = TRUE AND destination.is_active = TRUE
    ),
    sent AS (
      INSERT INTO bank_account_movements
        (id, account_id, direction, movement_type, amount_minor, currency_code,
         description, reference_type, reference_id, transfer_group_id, actor_id, created_at)
      SELECT ?, source_id, 'outflow', 'transfer_out', ?, currency_code,
             ?, 'transfer', ?, ?, ?, ?
      FROM pair RETURNING id
    ),
    received AS (
      INSERT INTO bank_account_movements
        (id, account_id, direction, movement_type, amount_minor, currency_code,
         description, reference_type, reference_id, transfer_group_id, actor_id, created_at)
      SELECT ?, destination_id, 'inflow', 'transfer_in', ?, currency_code,
             ?, 'transfer', ?, ?, ?, ?
      FROM pair CROSS JOIN sent RETURNING id
    )
    SELECT (SELECT COUNT(*) FROM sent) AS sent_count,
           (SELECT COUNT(*) FROM received) AS received_count
  `, [
    input.destinationAccountId, input.sourceAccountId,
    input.outflowId, safeMinor(input.amountMinor), input.notes, input.transferId, input.transferId,
    input.createdBy ?? null, input.createdAt,
    input.inflowId, safeMinor(input.amountMinor), input.notes, input.transferId, input.transferId,
    input.createdBy ?? null, input.createdAt,
  ]);
  if (Number(result?.sent_count ?? 0) !== 1 || Number(result?.received_count ?? 0) !== 1) return null;
  return listBankMovements.call(this, { limit: 10 });
}
