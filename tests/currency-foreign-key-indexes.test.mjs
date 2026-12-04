import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../migrations/0016_currency_foreign_key_indexes.sql", import.meta.url),
  "utf8",
);

test("migration 0016 adds a leading currency_code index for each currency foreign key", () => {
  const expected = [
    ["sales_orders", "idx_sales_orders_currency_code"],
    ["sales_order_items", "idx_sales_order_items_currency_code"],
    ["suppliers", "idx_suppliers_currency_code"],
    ["purchase_orders", "idx_purchase_orders_currency_code"],
    ["operating_expenses", "idx_operating_expenses_currency_code"],
    ["cash_register_movements", "idx_cash_register_movements_currency_code"],
  ];

  for (const [table, index] of expected) {
    assert.match(
      migration,
      new RegExp(
        "CREATE INDEX IF NOT EXISTS " + index +
        "\\s+ON " + table + " \\(currency_code\\)",
        "u",
      ),
      `Missing currency_code index for ${table}`,
    );
  }
});

test("currency index migration is idempotent and does not alter existing records", () => {
  assert.equal((migration.match(/CREATE INDEX IF NOT EXISTS/gu) || []).length, 6);
  assert.doesNotMatch(migration, /DROP TABLE|DELETE FROM|UPDATE \\w+ SET|ALTER TABLE/iu);
});
