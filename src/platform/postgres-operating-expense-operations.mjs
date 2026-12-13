export async function listOperatingExpenses({ from = null, to = null, limit = 100 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
  const filters = [], values = [];
  if (from) { filters.push("e.expense_date >= ?"); values.push(from); }
  if (to) { filters.push("e.expense_date <= ?"); values.push(to); }
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const rows = await this.queryAll(`
    SELECT e.id, e.description, e.category, e.currency_code, e.amount_minor,
      e.payment_method, e.base_currency_code, e.base_amount_minor, e.exchange_rate_to_base,
      e.expense_date, e.notes, e.created_at, e.planned_payment_count,
      e.payment_schedule_enabled, c.minor_unit, base_currency.minor_unit AS base_minor_unit
    FROM operating_expenses e
    JOIN currencies c ON c.code = e.currency_code
    LEFT JOIN currencies base_currency ON base_currency.code = e.base_currency_code
    ${where}
    ORDER BY e.expense_date DESC, e.created_at DESC, e.id DESC
    LIMIT ?
  `, [...values, safeLimit]);
  if (!rows.length) return [];
  const ids = rows.map(row => String(row.id));
  const paymentRows = await this.queryAll(`
    SELECT p.id, p.expense_id, p.amount_minor, p.payment_method, p.bank_account_id,
      p.currency_code, p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base,
      p.paid_at, p.created_at, c.minor_unit, bc.minor_unit AS base_minor_unit,
      ba.bank_name, ba.account_alias
    FROM operating_expense_payments p
    JOIN currencies c ON c.code = p.currency_code
    LEFT JOIN currencies bc ON bc.code = p.base_currency_code
    LEFT JOIN bank_accounts ba ON ba.id = p.bank_account_id
    WHERE p.expense_id IN (${ids.map(() => "?").join(",")})
    ORDER BY p.paid_at ASC, p.created_at ASC, p.id ASC
  `, ids);
  const paymentsByExpense = new Map(ids.map(id => [id, []]));
  for (const row of paymentRows) {
    const payment = {
      id: String(row.id), amount: Number(row.amount_minor) / (10 ** Number(row.minor_unit ?? 2)),
      currency: String(row.currency_code), paymentMethod: String(row.payment_method),
      bankAccountId: row.bank_account_id == null ? null : String(row.bank_account_id),
      bankLabel: row.bank_name ? String(row.bank_name) + " · " + String(row.account_alias ?? "") : null,
      baseCurrency: String(row.base_currency_code),
      baseAmount: Number(row.base_amount_minor) / (10 ** Number(row.base_minor_unit ?? 2)),
      exchangeRateToBase: Number(row.exchange_rate_to_base),
      paidAt: String(row.paid_at), createdAt: String(row.created_at ?? ""),
    };
    paymentsByExpense.get(String(row.expense_id))?.push(payment);
  }
  return rows.map(row => {
    const id = String(row.id);
    const paymentScheduleEnabled = row.payment_schedule_enabled === true || Number(row.payment_schedule_enabled) === 1;
    const amount = Number(row.amount_minor) / (10 ** Number(row.minor_unit ?? 2));
    const payments = paymentsByExpense.get(id) ?? [];
    const paidAmount = paymentScheduleEnabled
      ? payments.reduce((sum, payment) => sum + payment.amount, 0)
      : amount;
    return {
      id, description: String(row.description), category: String(row.category),
      currency: String(row.currency_code), amount,
      paymentMethod: String(row.payment_method ?? "other"),
      baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
      baseAmount: row.base_amount_minor == null ? null :
        Number(row.base_amount_minor) / (10 ** Number(row.base_minor_unit ?? 2)),
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      expenseDate: String(row.expense_date), notes: String(row.notes ?? ""),
      createdAt: String(row.created_at ?? ""),
      paymentScheduleEnabled,
      installmentCount: Number(row.planned_payment_count ?? 1),
      payments,
      paidAmount,
      outstanding: Math.max(0, amount - paidAmount),
      paidInstallmentCount: payments.length,
    };
  });
}

export async function createOperatingExpense(expense) {
  if (!expense?.id || !expense?.description || !expense?.currency ||
      !Number.isSafeInteger(expense.amountMinor) || expense.amountMinor <= 0 ||
      !["cash", "transfer", "card", "other"].includes(expense.paymentMethod) ||
      (!expense.paymentScheduleEnabled && expense.paymentMethod === "transfer" && !expense.bankAccountId) ||
      (!expense.paymentScheduleEnabled && expense.paymentMethod !== "transfer" && expense.bankAccountId) ||
      (expense.paymentScheduleEnabled && expense.bankAccountId) ||
      !expense.baseCurrency || !Number.isSafeInteger(expense.baseAmountMinor) || expense.baseAmountMinor < 0 ||
      !Number.isFinite(expense.exchangeRateToBase) || expense.exchangeRateToBase <= 0) {
    throw new TypeError("A validated operating expense with accounting snapshot is required");
  }
  const scheduled = expense.paymentScheduleEnabled === true;
  const installmentCount = Number(expense.installmentCount ?? 1);
  if (!Number.isSafeInteger(installmentCount) || installmentCount < 1 || installmentCount > 50) {
    throw new TypeError("A valid operating expense installment count is required");
  }
  const initial = expense.initialPayment ?? null;
  if (scheduled && initial && (
    !initial.id || !Number.isSafeInteger(initial.amountMinor) || initial.amountMinor <= 0 ||
    initial.amountMinor > expense.amountMinor ||
    !["cash", "transfer", "card", "other"].includes(initial.paymentMethod) ||
    (initial.paymentMethod === "transfer" && !initial.bankAccountId) ||
    (initial.paymentMethod !== "transfer" && initial.bankAccountId) ||
    !initial.baseCurrency || !Number.isSafeInteger(initial.baseAmountMinor) ||
    !Number.isFinite(initial.exchangeRateToBase) || initial.exchangeRateToBase <= 0
  )) throw new TypeError("A validated initial installment is required");
  if (scheduled && installmentCount === 1 && initial && initial.amountMinor !== expense.amountMinor) {
    throw new TypeError("A single installment must settle the full operating expense");
  }
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  const result = await this.queryFirst(`
    WITH inserted AS (
      INSERT INTO operating_expenses
        (id, description, category, currency_code, amount_minor, payment_method,
         base_currency_code, base_amount_minor, exchange_rate_to_base,
         expense_date, notes, created_at, bank_account_id,
         planned_payment_count, payment_schedule_enabled, paid_amount_minor, registered_payment_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING id
    ),
    first_payment AS (
      INSERT INTO operating_expense_payments
        (id, expense_id, currency_code, amount_minor, payment_method, bank_account_id,
         base_currency_code, base_amount_minor, exchange_rate_to_base, paid_at, created_at)
      SELECT ?, inserted.id, ?, ?, ?, ?, ?, ?, ?, ?, ?
      FROM inserted
      WHERE ? > 0
      RETURNING id
    )
    SELECT id FROM inserted
  `, [
    String(expense.id), String(expense.description), String(expense.category),
    String(expense.currency), expense.amountMinor, String(expense.paymentMethod),
    String(expense.baseCurrency), expense.baseAmountMinor, String(expense.exchangeRateToBase),
    String(expense.expenseDate), String(expense.notes ?? ""), createdAt,
    scheduled ? null : (expense.bankAccountId ?? null),
    scheduled ? installmentCount : 1, scheduled,
    scheduled ? (initial?.amountMinor ?? 0) : 0, scheduled && initial ? 1 : 0,
    String(initial?.id ?? "no-initial-payment-" + expense.id),
    String(expense.currency), initial?.amountMinor ?? 0, String(initial?.paymentMethod ?? "other"),
    initial?.bankAccountId ?? null, String(initial?.baseCurrency ?? expense.baseCurrency),
    initial?.baseAmountMinor ?? 0, String(initial?.exchangeRateToBase ?? expense.exchangeRateToBase),
    String(initial?.paidAt ?? expense.expenseDate), createdAt, initial?.amountMinor ?? 0,
  ]);
  if (!result?.id) throw new Error("The operating expense could not be persisted");
  return (await this.listOperatingExpenses({ limit: 300 })).find(item => item.id === String(expense.id)) ?? null;
}

export async function registerOperatingExpensePayment(expenseId, payment) {
  if (!payment?.id || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
      !["cash", "transfer", "card", "other"].includes(payment.paymentMethod) ||
      (payment.paymentMethod === "transfer" && !payment.bankAccountId) ||
      (payment.paymentMethod !== "transfer" && payment.bankAccountId) ||
      !payment.baseCurrency || !Number.isSafeInteger(payment.baseAmountMinor) ||
      !Number.isFinite(payment.exchangeRateToBase) || payment.exchangeRateToBase <= 0) {
    throw new TypeError("A validated operating expense payment is required");
  }
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  const result = await this.queryFirst(`
    WITH eligible_expense AS (
      UPDATE operating_expenses
      SET paid_amount_minor = paid_amount_minor + ?,
          registered_payment_count = registered_payment_count + 1
      WHERE id = ? AND payment_schedule_enabled = true
        AND currency_code = ?
        AND paid_amount_minor + ? <= amount_minor
        AND registered_payment_count < planned_payment_count
        AND (registered_payment_count + 1 < planned_payment_count
          OR paid_amount_minor + ? = amount_minor)
      RETURNING id, currency_code
    ),
    inserted AS (
      INSERT INTO operating_expense_payments
        (id, expense_id, currency_code, amount_minor, payment_method, bank_account_id,
         base_currency_code, base_amount_minor, exchange_rate_to_base, paid_at, created_at)
      SELECT ?, e.id, e.currency_code, ?, ?, ?, ?, ?, ?, ?, ?
      FROM eligible_expense e
      RETURNING id
    )
    SELECT id FROM inserted
  `, [
    payment.amountMinor, String(expenseId), String(payment.currency ?? ""), payment.amountMinor, payment.amountMinor,
    String(payment.id), payment.amountMinor, String(payment.paymentMethod), payment.bankAccountId ?? null,
    String(payment.baseCurrency), payment.baseAmountMinor, String(payment.exchangeRateToBase),
    String(payment.paidAt), createdAt,
  ]);
  if (!result?.id) throw new TypeError("El abono excede el saldo pendiente o el gasto no admite pagos adicionales");
  return (await this.listOperatingExpenses({ limit: 300 })).flatMap(item => item.payments ?? [])
    .find(item => item.id === String(payment.id)) ?? null;
}

export async function deleteOperatingExpense(expenseId) {
  const row = await this.queryFirst(
    "DELETE FROM operating_expenses WHERE id = ? AND NOT EXISTS (SELECT 1 FROM operating_expense_payments WHERE expense_id = operating_expenses.id) RETURNING id",
    [String(expenseId)],
  );
  return Boolean(row?.id);
}
