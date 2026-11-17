const MAX_QUANTITY = 100000;
const MAX_AMOUNT = 999999999999.99;
const MAX_SAFE_MINOR = Number.MAX_SAFE_INTEGER;
const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/u;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseDate(value, field) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new TypeError(field + " must use YYYY-MM-DD");
  }
  const parsed = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TypeError(field + " must be a valid calendar date");
  }
  return value;
}

function amountToMinor(value, currency, field) {
  if (value === "" || value === null || value === undefined) {
    throw new TypeError(field + " is required");
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) {
    throw new TypeError(field + " must be a non-negative amount within the supported range");
  }
  const scale = 10 ** Number(currency.minorUnit ?? currency.minor_unit ?? 2);
  const minor = Math.round(amount * scale);
  if (!Number.isSafeInteger(minor) || Math.abs(minor / scale - amount) > 1e-8) {
    throw new TypeError(field + " has too many decimal places for " + currency.code);
  }
  return minor;
}

function makeId(idFactory) {
  if (typeof idFactory === "function") return String(idFactory());
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  throw new Error("A secure ID generator is required");
}

export function validateFinanceDateRange({ from = "", to = "" } = {}) {
  const start = from ? parseDate(from, "from") : "";
  const end = to ? parseDate(to, "to") : "";
  if (Boolean(start) !== Boolean(end)) throw new TypeError("from and to must be supplied together");
  if (start && end <= start) throw new TypeError("to must be later than from");
  return { from: start, to: end };
}

export function prepareSaleRecord(input, {
  products = [],
  currencies = [],
  clock = () => new Date(),
  idFactory,
} = {}) {
  if (!isObject(input)) throw new TypeError("Sale input must be an object");

  const productId = typeof input.productId === "string" ? input.productId.trim() : "";
  const product = products.find(item => String(item.id) === productId);
  if (!product) throw new TypeError("Select an existing catalog product");

  const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
  const currency = currencies.find(item => item.code === currencyCode && item.enabled !== false && item.isEnabled !== false && item.is_enabled !== false);
  if (!currency) throw new TypeError("Sale currency must be enabled");

  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    throw new TypeError("quantity must be an integer between 1 and " + MAX_QUANTITY);
  }

  const soldOn = parseDate(input.soldOn, "soldOn");
  const unitSaleMinor = amountToMinor(input.salePrice, currency, "salePrice");
  if (unitSaleMinor <= 0) throw new TypeError("salePrice must be greater than zero");
  const unitCostMinor = amountToMinor(input.unitCost, currency, "unitCost");
  const extraExpenseMinor = amountToMinor(input.extraExpense ?? 0, currency, "extraExpense");

  const revenueMinor = quantity * unitSaleMinor;
  const costMinor = quantity * unitCostMinor;
  if (![revenueMinor, costMinor, extraExpenseMinor].every(Number.isSafeInteger)
      || revenueMinor + costMinor + extraExpenseMinor > MAX_SAFE_MINOR) {
    throw new TypeError("Sale totals exceed the supported safe amount");
  }

  const clockValue = clock();
  const now = clockValue instanceof Date ? clockValue : new Date(clockValue);
  if (Number.isNaN(now.getTime())) throw new TypeError("clock must return a valid date");

  return {
    id: makeId(idFactory),
    soldOn,
    productId,
    productName: String(product.name),
    quantity,
    currencyCode,
    unitSaleMinor,
    unitCostMinor,
    extraExpenseMinor,
    createdAt: now.toISOString(),
  };
}

export async function createFinanceSale({ repository, input, clock, idFactory } = {}) {
  if (!repository || typeof repository.listProducts !== "function"
      || typeof repository.listEnabledCurrencies !== "function"
      || typeof repository.saveSaleRecord !== "function") {
    throw new TypeError("Repository adapter must implement product, currency and sale record methods");
  }
  const [products, currencies] = await Promise.all([
    repository.listProducts(),
    repository.listEnabledCurrencies(),
  ]);
  const sale = prepareSaleRecord(input, { products, currencies, clock, idFactory });
  return repository.saveSaleRecord(sale);
}

export async function getFinanceDashboard({ repository, range = {} } = {}) {
  const normalizedRange = validateFinanceDateRange(range);
  if (!repository || typeof repository.listSaleRecords !== "function"
      || typeof repository.summarizeSaleRecords !== "function") {
    throw new TypeError("Repository adapter must implement sale listing and summary methods");
  }
  const [sales, summary] = await Promise.all([
    repository.listSaleRecords({ ...normalizedRange, limit: 50 }),
    repository.summarizeSaleRecords(normalizedRange),
  ]);
  return { sales, summary, range: normalizedRange };
}

export async function deleteFinanceSale({ repository, saleId } = {}) {
  if (!repository || typeof repository.deleteSaleRecord !== "function") {
    throw new TypeError("Repository adapter must implement deleteSaleRecord()");
  }
  const id = typeof saleId === "string" ? saleId.trim() : "";
  if (!id || id.length > 128) throw new TypeError("A valid sale record ID is required");
  return repository.deleteSaleRecord(id);
}
