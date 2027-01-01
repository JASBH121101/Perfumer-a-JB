import { normalizeStorefrontSettings, resolvePublicStorefrontSettings } from "../domain/storefront-settings.mjs";
import { normalizeProductTemplateDefinition } from "../domain/product-template-registry.mjs";
import { normalizeCatalogSettings } from "../domain/catalog-settings.mjs";
import { CATALOG_DEPARTMENTS } from "../domain/catalog-departments.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../domain/currency-settings.mjs";
import { applyProductPromotions, getProductPromotionFamilyOptions, normalizeProductPromotions } from "../domain/product-promotions.mjs";
import { buildFragranceAdvice, buildSimilarFragranceAlternatives } from "../advisor/fragrance/advisor.mjs";
import { buildCatalogCollectionIndex, resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminProduct,
  updateAdminCategoryStatus,
  updateAdminCategoryDepartment,
  updateAdminCategoryParent,
  updateAdminProduct,
} from "../engines/admin-engine.mjs";
import {
  buildPublicCatalog,
  getPublicProductDetail,
  getPublicSearchableKeys,
} from "../engines/site-engine.mjs";
import { createCatalogProcurementOperations } from "./catalog-application-procurement.mjs";

function projectHeroProducts({ ids, products, categories, fieldDefinitions, photosEnabled, locale, productTemplates }) {
  const byId = new Map((products || []).map(product => [String(product.id), product]));
  return (Array.isArray(ids) ? ids : []).map(id => byId.get(String(id))).filter(Boolean).map(product => {
    const projected = getPublicProductDetail({
      products: [product], categories, fieldDefinitions,
      slug: product.slug || String(product.id), photosEnabled, locale, productTemplates,
    });
    if (!projected) return null;
    const { contacts: _contacts, ...publicProduct } = projected;
    return publicProduct;
  }).filter(Boolean);
}

export class PurchaseStateConflictError extends Error {
  constructor(message = "La compra ya fue recibida o ya no está reservada; no se modificó el inventario.") {
    super(message);
    this.name = "PurchaseStateConflictError";
  }
}

export class PurchasePaymentConflictError extends Error {
  constructor(message = "El saldo de la compra cambió mientras se registraba el abono. Actualizá el historial antes de volver a intentar.") {
    super(message);
    this.name = "PurchasePaymentConflictError";
  }
}

function assertRepository(repository) {
  const required = [
    "listProducts", "listCategories", "listEnabledCurrencies",
    "listFieldDefinitions", "getCatalogSettings", "listBusinessContacts",
  ];
  if (!repository) throw new TypeError("Catalog repository is required");
  for (const method of required) {
    if (typeof repository[method] !== "function") {
      throw new TypeError("Catalog repository must implement " + method + "()");
    }
  }
}

function resolveCurrencyExchangeRate(fromCurrency, toCurrency, usdToNioRate) {
  const from = String(fromCurrency ?? "").trim().toUpperCase();
  const to = String(toCurrency ?? "").trim().toUpperCase();
  if (from === to) return 1;
  const rate = Number(usdToNioRate);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (from === "USD" && to === "NIO") return rate;
  if (from === "NIO" && to === "USD") return Number((1 / rate).toFixed(10));
  return null;
}

function normalizeCashRegisterAmounts(rawAmounts, currencies, label) {
  if (!rawAmounts || typeof rawAmounts !== "object" || Array.isArray(rawAmounts)) {
    throw new TypeError("Ingresá los importes de apertura o arqueo por moneda");
  }
  const supported = new Map(currencies.map(currency => [String(currency.code).toUpperCase(), currency]));
  for (const code of Object.keys(rawAmounts)) {
    if (!supported.has(String(code).toUpperCase())) {
      throw new TypeError("La moneda " + code + " no está habilitada para caja");
    }
  }
  if (!supported.size) throw new TypeError("No hay monedas habilitadas para abrir caja");
  return [...supported.values()].map(currency => {
    const code = String(currency.code).toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(rawAmounts, code)) {
      throw new TypeError("Falta el importe de " + code + " en " + label);
    }
    const amount = Number(rawAmounts[code]);
    const minorUnit = Number.isInteger(currency.minorUnit) ? currency.minorUnit : 2;
    const precision = 10 ** minorUnit;
    if (!Number.isFinite(amount) || amount < 0 || amount > 999999999 ||
        Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
      throw new TypeError("El importe de " + code + " debe ser cero o mayor y respetar sus decimales");
    }
    return { currency: code, amountMinor: Math.round(amount * precision) };
  });
}

function convertCurrencyMinor(amountMinor, fromCurrency, toCurrency, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || !Number.isFinite(rate) || rate <= 0) {
    throw new TypeError("El importe o la tasa de conversión no son válidos");
  }
  const fromScale = 10 ** (Number.isInteger(fromCurrency?.minorUnit) ? fromCurrency.minorUnit : 2);
  const toScale = 10 ** (Number.isInteger(toCurrency?.minorUnit) ? toCurrency.minorUnit : 2);
  const converted = Math.round((amountMinor / fromScale) * rate * toScale + Number.EPSILON);
  if (!Number.isSafeInteger(converted) || converted < 0) {
    throw new TypeError("El importe convertido supera el límite permitido");
  }
  return converted;
}

export function createCatalogApplication({ repository, clock, idFactory } = {}) {
  assertRepository(repository);

  return Object.freeze({
    async listAdminProducts() {
      return repository.listProducts();
    },

    async createProduct(input, options = {}) {
      return createAdminProduct({ repository, input, clock, idFactory, ...options });
    },

    async updateProduct(productId, input, options = {}) {
      return updateAdminProduct({ repository, productId, input, clock, ...options });
    },

    async deleteProduct(productId) {
      return deleteAdminProduct({ repository, productId });
    },


    async listCustomers() {
      if (typeof repository.listCustomers !== "function") throw new Error("Customer directory is not available in this repository");
      return repository.listCustomers();
    },

    async saveCustomer(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Customer input must be an object");
      if (typeof repository.listCustomers !== "function" || typeof repository.saveCustomer !== "function") {
        throw new Error("Customer persistence is not available in this repository");
      }
      const records = await repository.listCustomers();
      const id = String(input.id ?? "").trim();
      const existing = id ? records.find(customer => String(customer.id) === id) : null;
      if (id && !existing) throw new TypeError("El cliente que intentás editar ya no existe");
      const fullName = String(input.fullName ?? "").trim().replace(/\s+/gu, " ");
      if (fullName.length < 2 || fullName.length > 120) throw new TypeError("El nombre debe contener entre 2 y 120 caracteres");
      const rawPhone = String(input.phone ?? "").trim();
      const phoneDigits = rawPhone.replace(/\D/gu, "");
      if (rawPhone && (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^\+?[0-9\s().-]+$/u.test(rawPhone))) {
        throw new TypeError("El teléfono debe contener entre 8 y 15 dígitos");
      }
      const phone = rawPhone ? (rawPhone.startsWith("+") ? "+" : "") + phoneDigits : "";
      const email = String(input.email ?? "").trim().toLowerCase();
      if (email.length > 160 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))) {
        throw new TypeError("El correo electrónico no es válido");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      if (input.isActive !== undefined && typeof input.isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      const customer = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        fullName,
        phone,
        email,
        notes,
        isActive: input.isActive === undefined ? (existing?.isActive ?? true) : input.isActive,
      };
      return repository.saveCustomer(customer);
    },

    async setCustomerActive(customerId, isActive) {
      if (typeof isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      if (typeof repository.setCustomerActive !== "function" || typeof repository.listCustomers !== "function") {
        throw new Error("Customer status management is not available in this repository");
      }
      const customer = (await repository.listCustomers()).find(item => String(item.id) === String(customerId));
      if (!customer) return null;
      return repository.setCustomerActive(customerId, isActive);
    },

    async listSales() { return repository.listSales(); },
    async listStockMovements({ limit = 50 } = {}) {
      if (typeof repository.listStockMovements !== "function") {
        throw new Error("Stock movement history is not available in this repository");
      }
      return repository.listStockMovements({ limit });
    },

    async getCashRegisterState() {
      if (typeof repository.getCashRegisterState !== "function") {
        throw new Error("Cash register persistence is not available in this repository");
      }
      return repository.getCashRegisterState();
    },

    async openCashRegisterSession(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de apertura de caja no son válidos");
      }
      if (typeof repository.openCashRegisterSession !== "function") {
        throw new Error("Cash register opening is not available in this repository");
      }
      const currencies = await repository.listEnabledCurrencies();
      const openingBalances = normalizeCashRegisterAmounts(input.openingBalances, currencies, "la apertura");
      const note = String(input.note ?? "").trim();
      if (note.length > 500) throw new TypeError("La nota de apertura admite hasta 500 caracteres");
      const created = await repository.openCashRegisterSession({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        openingBalances, note,
      });
      if (!created) throw new TypeError("Ya existe una caja abierta. Cerrá la sesión actual antes de abrir otra.");
      return created;
    },

    async closeCashRegisterSession(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de cierre de caja no son válidos");
      }
      if (typeof repository.getCashRegisterState !== "function" ||
          typeof repository.closeCashRegisterSession !== "function") {
        throw new Error("Cash register closing is not available in this repository");
      }
      const state = await repository.getCashRegisterState();
      const session = state?.session;
      if (!session || session.status !== "open") {
        throw new TypeError("No hay una sesión de caja abierta para cerrar");
      }
      const currencies = (session.balances ?? []).map(balance => ({
        code: balance.currency, minorUnit: balance.minorUnit,
      }));
      const closingBalances = normalizeCashRegisterAmounts(input.closingBalances, currencies, "el arqueo");
      const note = String(input.note ?? "").trim();
      if (note.length > 500) throw new TypeError("La nota de cierre admite hasta 500 caracteres");
      const closed = await repository.closeCashRegisterSession({
        id: session.id, closingBalances, note,
      });
      if (!closed) throw new TypeError("La sesión de caja ya fue cerrada o dejó de estar disponible");
      return closed;
    },

    async recordCashRegisterMovement(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("El movimiento de caja no es válido");
      }
      if (typeof repository.getCashRegisterState !== "function" ||
          typeof repository.createCashRegisterMovement !== "function") {
        throw new Error("Manual cash movements are not available in this repository");
      }
      const state = await repository.getCashRegisterState();
      const session = state?.session;
      if (!session || session.status !== "open") {
        throw new TypeError("Abrí una sesión de caja antes de registrar entradas o retiros");
      }
      const direction = String(input.direction ?? "").trim().toLowerCase();
      if (!["inflow", "outflow"].includes(direction)) {
        throw new TypeError("Seleccioná si el efectivo entra o sale de caja");
      }
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const currencyRow = (session.balances ?? []).find(item => item.currency === currency);
      if (!currencyRow) throw new TypeError("Seleccioná una moneda incluida en la caja abierta");
      const amount = Number(input.amount);
      const precision = 10 ** (Number.isInteger(currencyRow.minorUnit) ? currencyRow.minorUnit : 2);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 ||
          Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El importe del movimiento debe ser mayor que cero y válido para " + currency);
      }
      const reason = String(input.reason ?? "").trim().replace(/\s+/gu, " ");
      if (reason.length < 2 || reason.length > 160) {
        throw new TypeError("El motivo debe contener entre 2 y 160 caracteres");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota del movimiento admite hasta 500 caracteres");
      const created = await repository.createCashRegisterMovement({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        direction, currency, amountMinor: Math.round(amount * precision), reason, notes,
      });
      if (!created) throw new TypeError("La caja ya está cerrada. Actualizá el estado antes de continuar.");
      return created;
    },

    async getSalesSummary({ from = null, to = null } = {}) {
      return repository.getSalesSummary({ from, to });
    },

    async getFinancialReconciliation({ from = null, to = null } = {}) {
      if (typeof repository.getFinancialReconciliation !== "function") {
        throw new Error("Financial reconciliation is not available in this repository");
      }
      const validDate = value => {
        if (value === null || value === undefined) return true;
        const dateValue = String(value);
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(dateValue)) return false;
        const parsed = new Date(dateValue + "T12:00:00Z");
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateValue;
      };
      if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
        throw new TypeError("El rango de fechas de conciliación no es válido");
      }
      return repository.getFinancialReconciliation({ from, to });
    },

    async listOperatingExpenses({ from = null, to = null, limit = 100 } = {}) {
      if (typeof repository.listOperatingExpenses !== "function") throw new Error("Operating expense ledger is not available in this repository");
      const validDate = value => {
        if (value === null || value === undefined) return true;
        const dateValue = String(value);
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(dateValue)) return false;
        const parsed = new Date(dateValue + "T12:00:00Z");
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateValue;
      };
      if (!validDate(from) || !validDate(to) || (from && to && from > to)) throw new TypeError("El rango de fechas de los gastos no es válido");
      const safeLimit = Number(limit);
      if (!Number.isSafeInteger(safeLimit) || safeLimit < 1 || safeLimit > 300) throw new TypeError("El límite debe estar entre 1 y 300 gastos");
      return repository.listOperatingExpenses({ from, to, limit: safeLimit });
    },

    async createOperatingExpense(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("El gasto debe ser un objeto válido");
      if (typeof repository.createOperatingExpense !== "function") throw new Error("Operating expense persistence is not available in this repository");
      const description = String(input.description ?? "").trim().replace(/\s+/gu, " ");
      if (description.length < 2 || description.length > 160) throw new TypeError("La descripción debe contener entre 2 y 160 caracteres");
      const category = String(input.category ?? "").trim().toLowerCase();
      const allowedCategories = ["delivery", "marketing", "rent", "utilities", "supplies", "packaging", "fees", "transport", "taxes", "other"];
      if (!allowedCategories.includes(category)) throw new TypeError("Seleccioná una categoría de gasto válida");
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const currencies = await repository.listEnabledCurrencies();
      const currencyDefinition = currencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 ||
          Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El monto total debe ser mayor que cero y válido para " + currency);
      }
      const expenseDate = String(input.expenseDate ?? "").trim();
      const validDate = value => {
        const parsed = new Date(value + "T12:00:00Z");
        return /^\d{4}-\d{2}-\d{2}$/u.test(value) && Number.isFinite(parsed.getTime()) &&
          parsed.toISOString().slice(0, 10) === value;
      };
      if (!validDate(expenseDate)) throw new TypeError("La fecha del gasto no es válida");
      // All newly created expenses use the installment ledger; historical rows remain legacy.
      const scheduled = true;
      const installmentCount = scheduled ? Number(input.installmentCount ?? 1) : 1;
      if (!Number.isSafeInteger(installmentCount) || installmentCount < 1 || installmentCount > 50) {
        throw new TypeError("La cantidad de pagos debe estar entre 1 y 50");
      }
      const legacyPaymentMethod = String(input.paymentMethod ?? "other").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(legacyPaymentMethod)) {
        throw new TypeError("Seleccioná un método de pago válido");
      }
      const initial = scheduled
        ? (input.initialPayment && typeof input.initialPayment === "object"
          ? input.initialPayment
          : (input.paymentMethod != null || input.bankAccountId != null
            ? { amount, paymentMethod: legacyPaymentMethod, bankAccountId: input.bankAccountId ?? null, paidAt: expenseDate }
            : { amount: 0 }))
        : { amount, paymentMethod: legacyPaymentMethod, bankAccountId: input.bankAccountId ?? null, paidAt: expenseDate };
      const initialAmount = Number(initial.amount ?? 0);
      if (!Number.isFinite(initialAmount) || initialAmount < 0 || initialAmount > amount ||
          Math.abs(Math.round(initialAmount * precision) / precision - initialAmount) > 1e-8) {
        throw new TypeError("El primer abono debe ser igual o mayor que cero y no superar el monto total");
      }
      const initialPaymentMethod = String(initial.paymentMethod ?? "other").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(initialPaymentMethod)) {
        throw new TypeError("Seleccioná un método de pago válido para el primer abono");
      }
      const initialBankAccountId = initialPaymentMethod === "transfer"
        ? (String(initial.bankAccountId ?? "").trim() || null)
        : null;
      if (initialAmount > 0 && initialPaymentMethod === "transfer" && !initialBankAccountId) {
        throw new TypeError("Seleccioná la cuenta bancaria desde la que se realizó el primer abono");
      }
      if (initialPaymentMethod !== "transfer" && initial.bankAccountId) {
        throw new TypeError("Solo los abonos por transferencia pueden asociarse a una cuenta bancaria");
      }
      const initialPaidAt = String(initial.paidAt ?? expenseDate).trim();
      if (initialAmount > 0 && !validDate(initialPaidAt)) throw new TypeError("La fecha del primer abono no es válida");
      if (installmentCount === 1 && initialAmount > 0 &&
          Math.abs(initialAmount - amount) > 1 / precision) {
        throw new TypeError("Si elegís un solo pago, el primer abono debe cubrir el monto total");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = currencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) {
        throw new TypeError("Configurá una moneda base contable habilitada (NIO o USD)");
      }
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) {
        throw new TypeError("Configurá la tasa vigente 1 USD = C$… antes de registrar gastos en una moneda distinta a la base contable");
      }
      const amountMinor = Math.round(amount * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      const initialPaymentMinor = Math.round(initialAmount * precision);
      const initialPaymentBaseAmountMinor = initialPaymentMinor > 0
        ? convertCurrencyMinor(initialPaymentMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase)
        : 0;
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      return repository.createOperatingExpense({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        description, category, currency, amountMinor, expenseDate, notes,
        paymentMethod: scheduled ? (initialPaymentMinor > 0 ? initialPaymentMethod : "other") : legacyPaymentMethod,
        bankAccountId: scheduled ? null : (legacyPaymentMethod === "transfer" ? initialBankAccountId : null),
        baseCurrency, baseAmountMinor, exchangeRateToBase,
        paymentScheduleEnabled: scheduled,
        installmentCount,
        initialPayment: scheduled && initialPaymentMinor > 0 ? {
          id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
          amountMinor: initialPaymentMinor, paymentMethod: initialPaymentMethod,
          bankAccountId: initialBankAccountId, paidAt: initialPaidAt,
          baseCurrency, baseAmountMinor: initialPaymentBaseAmountMinor, exchangeRateToBase,
        } : null,
      });
    },

    async registerOperatingExpensePayment(expenseId, input) {
      const id = String(expenseId ?? "").trim();
      if (!id || id.length > 128) throw new TypeError("El identificador del gasto no es válido");
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("El abono debe ser un objeto válido");
      if (typeof repository.listOperatingExpenses !== "function" ||
          typeof repository.registerOperatingExpensePayment !== "function") {
        throw new Error("Operating expense installment ledger is not available in this repository");
      }
      const expense = (await repository.listOperatingExpenses({ limit: 300 })).find(item => item.id === id);
      if (!expense) throw new TypeError("El gasto no existe o no está disponible");
      if (expense.paymentScheduleEnabled !== true) throw new TypeError("Este gasto histórico no admite nuevos abonos");
      const remaining = Number(expense.outstanding ?? (expense.amount - Number(expense.paidAmount ?? 0)));
      if (!(remaining > 0)) throw new TypeError("Este gasto ya está completamente pagado");
      const paymentCount = Array.isArray(expense.payments) ? expense.payments.length : 0;
      if (paymentCount >= Number(expense.installmentCount ?? 1)) {
        throw new TypeError("Ya se registraron todos los pagos acordados");
      }
      const currency = String(expense.currency ?? "").toUpperCase();
      const currencies = await repository.listEnabledCurrencies();
      const currencyDefinition = currencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda del gasto ya no está habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > remaining + 1 / precision ||
          Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El abono debe ser mayor que cero y no superar el saldo pendiente de " + currency);
      }
      if (paymentCount + 1 === Number(expense.installmentCount) &&
          Math.abs(amount - remaining) > 1 / precision) {
        throw new TypeError("El último pago debe liquidar el saldo pendiente completo");
      }
      const paymentMethod = String(input.paymentMethod ?? "").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) {
        throw new TypeError("Seleccioná un método de pago válido");
      }
      const bankAccountId = paymentMethod === "transfer" ? String(input.bankAccountId ?? "").trim() : "";
      if (paymentMethod === "transfer" && !bankAccountId) throw new TypeError("Seleccioná la cuenta bancaria del abono");
      if (paymentMethod !== "transfer" && input.bankAccountId) throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria");
      const paidAt = String(input.paidAt ?? "").trim();
      const parsedPaidAt = new Date(paidAt + "T12:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) || !Number.isFinite(parsedPaidAt.getTime()) ||
          parsedPaidAt.toISOString().slice(0, 10) !== paidAt) throw new TypeError("La fecha del abono no es válida");
      const currencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings() : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = currencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) throw new TypeError("Configurá una moneda base contable habilitada (NIO o USD)");
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) throw new TypeError("Configurá la tasa vigente 1 USD = C$… antes de registrar el abono");
      const amountMinor = Math.round(amount * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      return repository.registerOperatingExpensePayment(id, {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        amountMinor, currency, paymentMethod, bankAccountId: bankAccountId || null, paidAt,
        baseCurrency, baseAmountMinor, exchangeRateToBase,
      });
    },

    async deleteOperatingExpense(expenseId) {
      const id = String(expenseId ?? "").trim();
      if (!id || id.length > 128) throw new TypeError("El identificador del gasto no es válido");
      if (typeof repository.deleteOperatingExpense !== "function") throw new Error("Operating expense deletion is not available in this repository");
      return repository.deleteOperatingExpense(id);
    },

    async createSale(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sale input must be an object");
      const productId = String(input.productId ?? "").trim();
      const product = (await repository.listProducts()).find(item => String(item.id) === productId);
      if (!product) throw new TypeError("Seleccioná un producto válido del inventario");
      const quantity = Number(input.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw new TypeError("La cantidad debe ser un entero mayor que cero");
      const currency = String(input.currency ?? "").toUpperCase();
      const currencies = await repository.listEnabledCurrencies();
      const currencyDefinition = currencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = (value, field) => {
        const n = Number(value);
        if (value === undefined || value === null || value === "" || !Number.isFinite(n) || n < 0 || n > 999999999 || Math.abs(Math.round(n * precision) / precision - n) > 1e-8) throw new TypeError(field + " no es válido para " + currency);
        return Math.round(n * precision);
      };
      const soldAt = String(input.soldAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || new Date(soldAt + "T12:00:00Z").toISOString().slice(0, 10) !== soldAt) throw new TypeError("La fecha de venta no es válida");
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const saleCurrency = product.purchaseCostCurrencyCode ?? product.price?.currency;
      if (currency !== saleCurrency) {
        throw new TypeError("La venta y el costo de compra deben usar la misma moneda registrada en el producto");
      }
      const catalogPrice = product.prices?.[currency]
        ?? (product.price?.currency === currency ? product.price?.amount : undefined);
      const unitSalePrice = input.unitSalePrice === undefined || input.unitSalePrice === ""
        ? catalogPrice : input.unitSalePrice;
      const unitCost = product.purchaseCost;
      const availableStock = Number(product.stockQuantity ?? 0);
      const availability = resolveCatalogAvailability(product);
      const stockDeducted = availableStock >= quantity;
      if (availability === "out_of_stock") {
        throw new TypeError("El producto está marcado como agotado y no puede registrarse como venta.");
      }
      if (!stockDeducted && availability !== "on_order") {
        throw new TypeError("Existencias insuficientes. Actualizá el stock o marcá el producto como bajo pedido");
      }
      const sale = {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        productId, productName: product.name, quantity, currency,
        unitSaleMinor: amount(unitSalePrice, "Precio de venta"),
        unitCostMinor: amount(unitCost, "Costo de compra"),
        extraExpenseMinor: amount(input.extraExpense ?? 0, "Gasto adicional"),
        stockDeducted,
        soldAt, notes,
      };
      return repository.saveSale(sale);
    },


    async createSaleOrder(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sale order input must be an object");
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) {
        throw new TypeError("El carrito debe contener entre 1 y 30 productos");
      }
      const paymentType = String(input.paymentType ?? "cash").trim().toLowerCase();
      if (!["cash", "credit"].includes(paymentType)) throw new TypeError("El tipo de venta no es válido");
      const currency = String(input.currency ?? "").trim().toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
      const savedCurrencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : { baseCurrency: currency, usdToNioRate: null };
      const baseCurrency = String(savedCurrencySettings?.baseCurrency ?? currency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition) throw new TypeError("La moneda base contable ya no está habilitada");
      const usdToNioRate = savedCurrencySettings?.usdToNioRate;
      const baseExchangeRate = resolveCurrencyExchangeRate(currency, baseCurrency, usdToNioRate);
      if (baseExchangeRate === null) {
        throw new TypeError("Configurá la tasa vigente 1 USD = C$… en Ajustes antes de registrar ventas en otra moneda");
      }
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = (value, field, { optional = false } = {}) => {
        if (optional && (value === undefined || value === null || value === "")) return 0;
        const numeric = Number(value);
        if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999 ||
            Math.abs(Math.round(numeric * precision) / precision - numeric) > 1e-8) {
          throw new TypeError(field + " no es válido para " + currency);
        }
        return Math.round(numeric * precision);
      };
      const soldAt = String(input.soldAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || new Date(soldAt + "T12:00:00Z").toISOString().slice(0, 10) !== soldAt) {
        throw new TypeError("La fecha de venta no es válida");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const isHistorical = input.isHistorical === true;
      if (input.isHistorical !== undefined && typeof input.isHistorical !== "boolean") {
        throw new TypeError("El tipo de registro histórico no es válido");
      }
      if (isHistorical) {
        const clockValue = typeof clock === "function" ? clock() : new Date();
        const today = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString().slice(0, 10);
        if (soldAt > today) throw new TypeError("Una venta histórica no puede tener una fecha futura");
      }
      const products = await repository.listProducts();
      const customers = typeof repository.listCustomers === "function" ? await repository.listCustomers() : [];
      const seenProducts = new Set();
      const items = input.items.map(raw => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("Un producto del carrito no es válido");
        const quantity = Number(raw.quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) {
          throw new TypeError("La cantidad de cada producto debe ser un entero mayor que cero");
        }

        if (isHistorical) {
          const productName = String(raw.productName ?? raw.name ?? "").trim().replace(/\s+/gu, " ");
          if (productName.length < 2 || productName.length > 120) {
            throw new TypeError("El nombre del perfume histórico debe contener entre 2 y 120 caracteres");
          }
          const dedupeKey = productName.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es-NI");
          if (seenProducts.has(dedupeKey)) throw new TypeError("Cada perfume histórico debe aparecer una sola vez en el detalle");
          seenProducts.add(dedupeKey);
          const unitSaleMinor = amount(raw.unitSalePrice, "Precio de venta");
          const unitCostMinor = amount(raw.unitCost, "Costo de compra");
          const baseUnitCostMinor = convertCurrencyMinor(unitCostMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
          return {
            id: "",
            productId: null,
            productName,
            categoryId: "",
            quantity,
            currency,
            unitSaleMinor,
            unitCostMinor,
            baseCostCurrencyCode: baseCurrency,
            baseUnitCostMinor,
            stockDeducted: false,
          };
        }

        const productId = String(raw.productId ?? "").trim();
        if (!productId || seenProducts.has(productId)) throw new TypeError("Cada producto debe aparecer una sola vez en el carrito");
        seenProducts.add(productId);
        const product = products.find(item => String(item.id) === productId);
        if (!product) throw new TypeError("Uno de los productos del carrito ya no existe");
        const productCostCurrency = String(product.purchaseCostCurrencyCode ?? product.price?.currency ?? "").trim().toUpperCase();
        const productCostCurrencyDefinition = enabledCurrencies.find(item => item.code === productCostCurrency);
        if (!productCostCurrencyDefinition) throw new TypeError("La moneda del costo de inventario no está habilitada");
        const catalogPrice = product.prices?.[currency] ?? (product.price?.currency === currency ? product.price?.amount : undefined);
        const unitSaleMinor = amount(raw.unitSalePrice === undefined || raw.unitSalePrice === "" ? catalogPrice : raw.unitSalePrice, "Precio de venta");
        const rawPurchaseCost = Number(product.purchaseCost);
        const purchaseCostPrecision = 10 ** (Number.isInteger(productCostCurrencyDefinition.minorUnit) ? productCostCurrencyDefinition.minorUnit : 2);
        if (!Number.isFinite(rawPurchaseCost) || rawPurchaseCost < 0 || rawPurchaseCost > 999999999 ||
            Math.abs(Math.round(rawPurchaseCost * purchaseCostPrecision) / purchaseCostPrecision - rawPurchaseCost) > 1e-8) {
          throw new TypeError("El costo de inventario no es válido para " + productCostCurrency);
        }
        const purchaseCostMinor = Math.round(rawPurchaseCost * purchaseCostPrecision);
        const costRateToSale = resolveCurrencyExchangeRate(productCostCurrency, currency, usdToNioRate);
        if (costRateToSale === null) throw new TypeError("Configurá la tasa para convertir el costo de " + productCostCurrency + " a " + currency);
        const unitCostMinor = convertCurrencyMinor(purchaseCostMinor, productCostCurrencyDefinition, currencyDefinition, costRateToSale);
        const costRateToBase = resolveCurrencyExchangeRate(productCostCurrency, baseCurrency, usdToNioRate);
        if (costRateToBase === null) throw new TypeError("Configurá la tasa para convertir el costo de " + productCostCurrency + " a " + baseCurrency);
        const baseUnitCostMinor = convertCurrencyMinor(purchaseCostMinor, productCostCurrencyDefinition, baseCurrencyDefinition, costRateToBase);
        const stockQuantity = Number(product.stockQuantity ?? 0);
        const availability = resolveCatalogAvailability(product);
        const stockDeducted = stockQuantity >= quantity;
        if (availability === "out_of_stock") {
          throw new TypeError(product.name + " está marcado como agotado y no puede incluirse en una venta.");
        }
        if (!stockDeducted && availability !== "on_order") {
          throw new TypeError("Existencias insuficientes para " + product.name + ". Actualizá el inventario o marcá el producto como bajo pedido");
        }
        return {
          id: "",
          productId,
          productName: String(product.name),
          categoryId: String(product.categoryId ?? ""),
          quantity,
          currency,
          unitSaleMinor,
          unitCostMinor,
          baseCostCurrencyCode: baseCurrency,
          baseUnitCostMinor,
          stockDeducted,
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + item.unitSaleMinor * item.quantity, 0);
      if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor > 999999999999999) throw new TypeError("El subtotal supera el límite permitido");
      const perfumeSubtotalMinor = isHistorical ? 0 : items.filter(item => item.categoryId === "perfumes")
        .reduce((sum, item) => sum + item.unitSaleMinor * item.quantity, 0);
      const perfumeUnits = isHistorical ? 0 : items.filter(item => item.categoryId === "perfumes")
        .reduce((sum, item) => sum + item.quantity, 0);
      // Approved Perfumería JB combo rules: NIO C$100 off a duo and C$200 off a trio.
      // The discount is included once in the order total, never recorded as a second sale.
      const defaultComboDiscountMinor = currency === "NIO"
        ? Math.floor(perfumeUnits / 3) * 20000 + (perfumeUnits % 3 === 2 ? 10000 : 0)
        : 0;
      const discountMinor = Math.min(perfumeSubtotalMinor, defaultComboDiscountMinor);
      const totalMinor = subtotalMinor - discountMinor;
      const extraExpenseMinor = amount(input.extraExpense ?? 0, "Gasto adicional", { optional: true });
      const customerId = String(input.customerId ?? "").trim() || null;
      let customer = null;
      if (customerId) {
        customer = customers.find(item => String(item.id) === customerId);
        if (!customer || customer.isActive === false) throw new TypeError("Seleccioná un cliente activo");
      }
      if (paymentType === "credit" && !customerId) throw new TypeError("Las ventas al crédito requieren un cliente registrado y activo");
      if (isHistorical && !customerId) throw new TypeError("Las ventas históricas requieren asociar un cliente registrado y activo");
      if (input.initialPayments !== undefined && !Array.isArray(input.initialPayments)) throw new TypeError("Las formas de pago iniciales deben enviarse en una lista");
      const suppliedInitialPayments = Array.isArray(input.initialPayments);
      const legacyInitialPaymentMinor = paymentType === "cash"
        ? totalMinor
        : amount(input.initialPayment ?? 0, "Prima o abono inicial", { optional: true });
      const paymentMethodSet = new Set(["transfer", "cash", "cash_on_delivery"]);
      const rawInitialPayments = suppliedInitialPayments
        ? input.initialPayments
        : (legacyInitialPaymentMinor > 0
          ? [{ amount: legacyInitialPaymentMinor / precision, paymentMethod: input.paymentMethod ?? "cash" }]
          : []);
      if (!Array.isArray(rawInitialPayments) || rawInitialPayments.length > 5) {
        throw new TypeError("Una venta admite hasta 5 formas de pago iniciales");
      }
      const initialPayments = rawInitialPayments.map((rawPayment, index) => {
        if (!rawPayment || typeof rawPayment !== "object" || Array.isArray(rawPayment)) {
          throw new TypeError("La forma de pago inicial " + (index + 1) + " no es válida");
        }
        const tenderCurrency = String(rawPayment.currency ?? rawPayment.currencyCode ?? currency).trim().toUpperCase();
        const tenderCurrencyDefinition = enabledCurrencies.find(item => item.code === tenderCurrency);
        if (!tenderCurrencyDefinition) throw new TypeError("Seleccioná una moneda habilitada para cada cobro");
        const tenderScale = 10 ** (Number.isInteger(tenderCurrencyDefinition.minorUnit) ? tenderCurrencyDefinition.minorUnit : 2);
        const numericAmount = Number(rawPayment.amount);
        if (rawPayment.amount === undefined || rawPayment.amount === null || rawPayment.amount === "" ||
            !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 999999999 ||
            Math.abs(Math.round(numericAmount * tenderScale) / tenderScale - numericAmount) > 1e-8) {
          throw new TypeError("Cada importe recibido debe ser mayor que cero y válido para " + tenderCurrency);
        }
        const tenderAmountMinor = Math.round(numericAmount * tenderScale);
        const exchangeRateToOrder = resolveCurrencyExchangeRate(tenderCurrency, currency, usdToNioRate);
        if (exchangeRateToOrder === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + currency);
        }
        const appliedAmountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, currencyDefinition, exchangeRateToOrder);
        if (appliedAmountMinor <= 0) throw new TypeError("El importe recibido no cubre ninguna unidad mínima de " + currency);
        const exchangeRateToBase = resolveCurrencyExchangeRate(tenderCurrency, baseCurrency, usdToNioRate);
        if (exchangeRateToBase === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + baseCurrency);
        }
        const baseAmountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
        const method = String(rawPayment.paymentMethod ?? rawPayment.method ?? "cash").trim().toLowerCase();
        if (!paymentMethodSet.has(method)) throw new TypeError("Seleccioná una forma de pago válida para cada importe");
        const bankAccountId = method === "transfer"
          ? (String(rawPayment.bankAccountId ?? "").trim() || null)
          : null;
        if (method === "transfer" && !bankAccountId) {
          throw new TypeError("Seleccioná la cuenta bancaria donde se recibió la transferencia");
        }
        if (method !== "transfer" && rawPayment.bankAccountId) {
          throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria");
        }
        return {
          bankAccountId,
          amountMinor: appliedAmountMinor,
          tenderAmountMinor,
          tenderCurrency,
          exchangeRateToOrder,
          baseCurrency,
          baseAmountMinor,
          exchangeRateToBase,
          method,
          paymentKind: "initial",
          paidAt: soldAt,
        };
      });
      const initialPaymentMinor = initialPayments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      const baseReceivedMinor = initialPayments.reduce((sum, payment) => sum + payment.baseAmountMinor, 0);
      if (!Number.isSafeInteger(initialPaymentMinor) || !Number.isSafeInteger(baseReceivedMinor)) {
        throw new TypeError("La suma de los pagos iniciales supera el límite permitido");
      }
      if (initialPaymentMinor > totalMinor) throw new TypeError("La suma de los pagos iniciales convertida no puede superar el total de la venta");
      if (paymentType === "cash" && initialPaymentMinor !== totalMinor) {
        throw new TypeError("En una venta de contado, los pagos convertidos deben cubrir el total de la venta");
      }
      const balanceMinor = totalMinor - initialPaymentMinor;
      const baseSubtotalMinor = convertCurrencyMinor(subtotalMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseDiscountMinor = convertCurrencyMinor(discountMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseTotalMinor = baseSubtotalMinor - baseDiscountMinor;
      const baseExtraExpenseMinor = convertCurrencyMinor(extraExpenseMinor, currencyDefinition, baseCurrencyDefinition, baseExchangeRate);
      const baseCostMinor = items.reduce((sum, item) => sum + item.baseUnitCostMinor * item.quantity, 0);
      if (!Number.isSafeInteger(baseCostMinor) || baseCostMinor < 0) throw new TypeError("El costo base de la venta supera el límite permitido");
      const dueDate = String(input.dueDate ?? "").trim() || null;
      if (paymentType === "credit" && balanceMinor > 0) {
        if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/u.test(dueDate) ||
            new Date(dueDate + "T12:00:00Z").toISOString().slice(0, 10) !== dueDate || dueDate < soldAt) {
          throw new TypeError("La fecha de vencimiento debe ser válida y no anterior a la fecha de venta");
        }
      }
      const orderId = String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const createdAtValue = typeof clock === "function" ? clock() : new Date();
      const createdAt = (createdAtValue instanceof Date ? createdAtValue : new Date(createdAtValue)).toISOString();
      for (const [index, item] of items.entries()) item.id = orderId + "-item-" + (index + 1);
      const recordedInitialPayments = initialPayments.map((payment, index) => ({
        id: initialPayments.length === 1
          ? orderId + "-initial-payment"
          : orderId + "-initial-payment-" + (index + 1),
        ...payment,
      }));
      const initialPayment = recordedInitialPayments.length === 1 ? recordedInitialPayments[0] : null;
      const order = {
        id: orderId, customerId, customerName: customer?.fullName ?? null, currency, paymentType, isHistorical,
        subtotalMinor, discountMinor, totalMinor, paidMinor: initialPaymentMinor, balanceMinor,
        baseCurrency, baseExchangeRate, baseSubtotalMinor, baseDiscountMinor, baseTotalMinor, baseExtraExpenseMinor,
        baseReceivedMinor, baseCostMinor,
        extraExpenseMinor, dueDate: balanceMinor > 0 ? dueDate : null, soldAt, notes, createdAt,
        items, initialPayment, initialPayments: recordedInitialPayments,
      };
      if (typeof repository.saveSaleOrder !== "function") throw new Error("Sale order persistence is not available in this repository");
      return repository.saveSaleOrder(order);
    },

    async listSaleOrders(options = {}) {
      if (typeof repository.listSaleOrders !== "function") throw new Error("Sale order listing is not available in this repository");
      return repository.listSaleOrders(options);
    },

    async getCreditSummary() {
      if (typeof repository.getCreditSummary !== "function") throw new Error("Credit portfolio summary is not available in this repository");
      return repository.getCreditSummary();
    },

    async listSaleOrderPayments(orderId) {
      if (typeof repository.listSaleOrderPayments !== "function") throw new Error("Payment history is not available in this repository");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es válida");
      const order = typeof repository.getSaleOrder === "function"
        ? await repository.getSaleOrder(normalizedId)
        : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de crédito no existe");
      return repository.listSaleOrderPayments(normalizedId);
    },

    async listSaleOrderAdjustments(orderId) {
      if (typeof repository.listSaleOrderAdjustments !== "function") throw new Error("Credit adjustment history is not available in this repository");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es válida");
      const order = typeof repository.getSaleOrder === "function"
        ? await repository.getSaleOrder(normalizedId)
        : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de crédito no existe");
      return repository.listSaleOrderAdjustments(normalizedId);
    },

    async registerCreditAdjustment(orderId, input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Los datos de la condonación no son válidos");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es válida");
      const order = typeof repository.getSaleOrder === "function"
        ? await repository.getSaleOrder(normalizedId)
        : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de crédito no existe");
      if (order.paymentType !== "credit") throw new TypeError("Solo se puede condonar el saldo de una venta al crédito");
      const reason = String(input.reason ?? "").trim().replace(/\s+/gu, " ");
      if (reason.length < 3 || reason.length > 300) throw new TypeError("Indicá un motivo de condonación de entre 3 y 300 caracteres");
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currency = String(order.currency ?? "").toUpperCase();
      const currencyDefinition = enabledCurrencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda de la cuenta ya no está habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const numericAmount = Number(input.amount);
      if (input.amount === undefined || input.amount === null || input.amount === "" ||
          !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 999999999 ||
          Math.abs(Math.round(numericAmount * precision) / precision - numericAmount) > 1e-8) {
        throw new TypeError("El importe a condonar debe ser mayor que cero y válido para " + currency);
      }
      const amountMinor = Math.round(numericAmount * precision);
      const balanceMinor = Number.isSafeInteger(order.balanceMinor)
        ? order.balanceMinor
        : Math.round(Number(order.balance ?? 0) * precision);
      if (balanceMinor <= 0) throw new TypeError("Esta venta ya está liquidada; no tiene saldo que condonar");
      if (amountMinor > balanceMinor) throw new TypeError("La condonación no puede superar el saldo pendiente de " + (balanceMinor / precision) + " " + currency);
      const adjustedAt = String(input.adjustedAt ?? "").trim();
      const parsedDate = /^\d{4}-\d{2}-\d{2}$/u.test(adjustedAt)
        ? new Date(adjustedAt + "T12:00:00Z")
        : null;
      if (!parsedDate || !Number.isFinite(parsedDate.getTime()) ||
          parsedDate.toISOString().slice(0, 10) !== adjustedAt ||
          adjustedAt < String(order.soldAt ?? "")) {
        throw new TypeError("La fecha de condonación debe ser válida y no anterior a la venta");
      }
      const createdAtValue = typeof clock === "function" ? clock() : new Date();
      const createdAt = (createdAtValue instanceof Date ? createdAtValue : new Date(createdAtValue)).toISOString();
      if (typeof repository.saveCreditAdjustment !== "function") throw new Error("Credit adjustment persistence is not available in this repository");
      const updatedOrder = await repository.saveCreditAdjustment({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        orderId: normalizedId,
        amountMinor,
        reason,
        adjustedAt,
        createdAt,
      });
      if (!updatedOrder) throw new TypeError("El saldo cambió durante la condonación. Actualizá la cartera e intentá de nuevo");
      return updatedOrder;
    },

    async registerCreditPayment(orderId, input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Los datos del abono no son válidos");
      const normalizedId = String(orderId ?? "").trim();
      if (!normalizedId) throw new TypeError("La cuenta solicitada no es válida");
      const order = typeof repository.getSaleOrder === "function"
        ? await repository.getSaleOrder(normalizedId)
        : (await repository.listSaleOrders({ orderId: normalizedId, limit: 1 }))[0] ?? null;
      if (!order) throw new TypeError("La cuenta de crédito no existe");
      if (order.paymentType !== "credit") throw new TypeError("Solo se pueden registrar abonos en ventas al crédito");
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currency = String(order.currency ?? "").toUpperCase();
      const currencyDefinition = enabledCurrencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda de la cuenta ya no está habilitada");
      const savedCurrencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : { baseCurrency: order.baseCurrency || currency, usdToNioRate: null };
      const baseCurrency = String(order.baseCurrency ?? savedCurrencySettings?.baseCurrency ?? currency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition) throw new TypeError("La moneda base contable de la cuenta ya no está habilitada");
      const usdToNioRate = savedCurrencySettings?.usdToNioRate;
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const rawPayments = Array.isArray(input.payments)
        ? input.payments
        : [{
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          currency: input.currency ?? input.currencyCode,
          bankAccountId: input.bankAccountId,
        }];
      if (rawPayments.length < 1 || rawPayments.length > 5) {
        throw new TypeError("Un abono admite entre 1 y 5 formas de pago");
      }
      const payments = rawPayments.map((rawPayment, index) => {
        if (!rawPayment || typeof rawPayment !== "object" || Array.isArray(rawPayment)) {
          throw new TypeError("La forma de pago " + (index + 1) + " no es válida");
        }
        const tenderCurrency = String(rawPayment.currency ?? rawPayment.currencyCode ?? currency).trim().toUpperCase();
        const tenderCurrencyDefinition = enabledCurrencies.find(item => item.code === tenderCurrency);
        if (!tenderCurrencyDefinition) throw new TypeError("Seleccioná una moneda habilitada para cada cobro");
        const tenderScale = 10 ** (Number.isInteger(tenderCurrencyDefinition.minorUnit) ? tenderCurrencyDefinition.minorUnit : 2);
        const numericAmount = Number(rawPayment.amount);
        if (rawPayment.amount === undefined || rawPayment.amount === null || rawPayment.amount === "" ||
            !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 999999999 ||
            Math.abs(Math.round(numericAmount * tenderScale) / tenderScale - numericAmount) > 1e-8) {
          throw new TypeError("Cada importe del abono debe ser mayor que cero y válido para " + tenderCurrency);
        }
        const tenderAmountMinor = Math.round(numericAmount * tenderScale);
        const exchangeRateToOrder = resolveCurrencyExchangeRate(tenderCurrency, currency, usdToNioRate);
        if (exchangeRateToOrder === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + currency);
        }
        const amountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, currencyDefinition, exchangeRateToOrder);
        if (amountMinor <= 0) throw new TypeError("El importe recibido no cubre ninguna unidad mínima de " + currency);
        const exchangeRateToBase = resolveCurrencyExchangeRate(tenderCurrency, baseCurrency, usdToNioRate);
        if (exchangeRateToBase === null) {
          throw new TypeError("No hay tasa configurada para convertir " + tenderCurrency + " a " + baseCurrency);
        }
        const baseAmountMinor = convertCurrencyMinor(tenderAmountMinor, tenderCurrencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
        const method = String(rawPayment.paymentMethod ?? rawPayment.method ?? "cash").trim().toLowerCase();
        if (!["transfer", "cash", "cash_on_delivery"].includes(method)) {
          throw new TypeError("Seleccioná una forma de pago válida para cada importe");
        }
        const bankAccountId = method === "transfer"
          ? (String(rawPayment.bankAccountId ?? "").trim() || null)
          : null;
        if (method === "transfer" && !bankAccountId) {
          throw new TypeError("Seleccioná la cuenta bancaria donde se recibió la transferencia");
        }
        if (method !== "transfer" && rawPayment.bankAccountId) {
          throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria");
        }
        return { amountMinor, tenderAmountMinor, tenderCurrency, exchangeRateToOrder, baseAmountMinor, baseCurrency, exchangeRateToBase, method, bankAccountId };
      });
      const amountMinor = payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      const baseAmountMinor = payments.reduce((sum, payment) => sum + payment.baseAmountMinor, 0);
      if (!Number.isSafeInteger(amountMinor) || !Number.isSafeInteger(baseAmountMinor)) {
        throw new TypeError("La suma del abono convertido supera el límite permitido");
      }
      const balanceMinor = Number.isSafeInteger(order.balanceMinor)
        ? order.balanceMinor
        : Math.round(Number(order.balance ?? 0) * precision);
      if (balanceMinor <= 0) throw new TypeError("Esta cuenta ya está liquidada; no admite más abonos");
      if (amountMinor > balanceMinor) throw new TypeError("El abono convertido no puede superar el saldo pendiente de " + (balanceMinor / precision) + " " + currency);
      const paidAt = String(input.paidAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) ||
          new Date(paidAt + "T12:00:00Z").toISOString().slice(0, 10) !== paidAt ||
          paidAt < String(order.soldAt ?? "")) {
        throw new TypeError("La fecha del abono debe ser válida y no anterior a la venta");
      }
      const createdAtValue = typeof clock === "function" ? clock() : new Date();
      const createdAt = (createdAtValue instanceof Date ? createdAtValue : new Date(createdAtValue)).toISOString();
      const paymentRows = payments.map(payment => ({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        orderId: normalizedId,
        amountMinor: payment.amountMinor,
        tenderAmountMinor: payment.tenderAmountMinor,
        tenderCurrency: payment.tenderCurrency,
        exchangeRateToOrder: payment.exchangeRateToOrder,
        baseAmountMinor: payment.baseAmountMinor,
        baseCurrency: payment.baseCurrency,
        exchangeRateToBase: payment.exchangeRateToBase,
        method: payment.method,
        bankAccountId: payment.bankAccountId ?? null,
        paymentKind: "installment",
        paidAt,
        createdAt,
      }));
      let updatedOrder;
      if (paymentRows.length === 1) {
        if (typeof repository.saveCreditPayment !== "function") throw new Error("Credit payment persistence is not available in this repository");
        updatedOrder = await repository.saveCreditPayment(paymentRows[0]);
      } else {
        if (typeof repository.saveCreditPayments !== "function") {
          throw new Error("Split credit payment persistence is not available in this repository");
        }
        updatedOrder = await repository.saveCreditPayments(paymentRows);
      }
      if (!updatedOrder) throw new TypeError("El saldo cambió durante el registro. Actualizá la cartera e intentá de nuevo");
      return updatedOrder;
    },

    async deleteSale(saleId) { return repository.deleteSale(saleId); },

    async listCategories() {
      return repository.listCategories();
    },

    async listProductPromotions() {
      const settings = await repository.getCatalogSettings();
      return settings.productPromotions ?? [];
    },

    async saveProductPromotions(input) {
      if (typeof repository.saveProductPromotions !== "function") {
        throw new Error("Product promotion persistence is not available in this repository");
      }
      const normalized = normalizeProductPromotions(input);
      const [products, categories] = await Promise.all([repository.listProducts(), repository.listCategories()]);
      const availableFamilies = new Set(getProductPromotionFamilyOptions(products));
      for (const promotion of normalized) {
        if (promotion.targetType === "product" && !products.some(item => String(item.id) === promotion.targetId)) {
          throw new TypeError("La promoción apunta a un producto que ya no existe.");
        }
        if (promotion.targetType === "commercial_family" && !availableFamilies.has(promotion.targetId)) {
          throw new TypeError("La promoción apunta a un tipo de fragancia que ya no está disponible.");
        }
        if (promotion.targetType === "category" && !categories.some(item => String(item.id) === promotion.targetId && item.isActive !== false)) {
          throw new TypeError("La promoción debe apuntar a una categoría activa.");
        }
      }
      return repository.saveProductPromotions(normalized);
    },

    async createCategory(input) {
      return createAdminCategory({ repository, input, idFactory });
    },

    async saveProductTemplate(input) {
      if (typeof repository.saveProductTemplate !== "function") {
        throw new Error("Product template persistence is not available in this repository");
      }
      const template = normalizeProductTemplateDefinition(input);
      return repository.saveProductTemplate({ ...template, isActive: input?.isActive !== false });
    },

    async setCategoryActive(categoryId, isActive) {
      return updateAdminCategoryStatus({ repository, categoryId, isActive });
    },

    async setCategoryDepartment(categoryId, departmentId) {
      return updateAdminCategoryDepartment({ repository, categoryId, departmentId });
    },

    async setCategoryParent(categoryId, parentCategoryId) {
      return updateAdminCategoryParent({ repository, categoryId, parentCategoryId });
    },

    async getPublicCatalog({ filters = {}, locale = "es", pageSize = 12 } = {}) {
      const currentTime = typeof clock === "function" ? clock() : new Date();
      if (typeof repository.getPublicCatalogPage === "function") {
        const [categories, contacts, fieldDefinitions, settings, productTemplates] = await Promise.all([
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings(),
          typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
        ]);
        const templateCategories = [...new Set([
          "perfumes", "body-mist", "sets", "decants", "general-products",
          ...productTemplates.map(template => String(template.id)),
        ])];
        const searchableKeysByCategory = Object.fromEntries(templateCategories.map(categoryId => [
          categoryId,
          getPublicSearchableKeys(categoryId, fieldDefinitions, locale, productTemplates),
        ]));
        const selectedDepartment = CATALOG_DEPARTMENTS.find(item => item.id === String(filters.department ?? "").trim().toLowerCase()) ?? null;
        const departmentCategoryIds = selectedDepartment
          ? categories.filter(category => {
            const parentId = category.parentCategoryId ?? category.parent_category_id ?? null;
            const parent = parentId == null ? null : categories.find(item => String(item.id) === String(parentId));
            const departmentId = category.departmentId ?? parent?.departmentId ?? parent?.department_id ?? null;
            return category.isActive !== false && departmentId === selectedDepartment.id;
          }).map(category => String(category.id))
          : undefined;
        const requestedCollection = String(filters.collection ?? "").trim();
        const curatedCollection = requestedCollection.startsWith("curated:")
          ? (settings.storefront?.curatedCollections ?? []).find(item => "curated:" + item.id === requestedCollection)
          : null;
        const pageFilters = {
          ...filters,
          ...(selectedDepartment ? { departmentCategoryIds } : {}),
          ...(requestedCollection.startsWith("curated:") ? { productIds: curatedCollection?.productIds ?? [] } : {}),
        };
        const page = await repository.getPublicCatalogPage({
          filters: pageFilters,
          locale,
          pageSize,
          searchableKeysByCategory,
        });
        const categoryIdSet = new Set(page.categoryIds || []);
        for (const category of categories) {
          const parentId = category.parentCategoryId ?? category.parent_category_id ?? null;
          if (parentId != null && categoryIdSet.has(String(category.id))) categoryIdSet.add(String(parentId));
        }
        const allAvailableCategories = categories
          .filter(category => category.isActive !== false && categoryIdSet.has(String(category.id)))
          .map(category => {
            const parentCategoryId = category.parentCategoryId ?? category.parent_category_id ?? null;
            const parent = parentCategoryId == null ? null : categories.find(item => String(item.id) === String(parentCategoryId));
            return {
              id: String(category.id),
              name: String(category.name ?? ""),
              slug: category.slug || String(category.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""),
              departmentId: category.departmentId ?? parent?.departmentId ?? parent?.department_id ?? null,
              parentCategoryId: parentCategoryId == null ? null : String(parentCategoryId),
              parentCategoryName: parent?.name ?? null,
              templateId: category.templateId ?? category.template_id ?? null,
              sortOrder: Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "es"));
        const activeDepartmentIds = new Set(allAvailableCategories.map(category => category.departmentId).filter(Boolean));
        const availableDepartments = CATALOG_DEPARTMENTS.filter(department => activeDepartmentIds.has(department.id));
        const availableCategories = selectedDepartment
          ? allAvailableCategories.filter(category => category.departmentId === selectedDepartment.id)
          : allAvailableCategories;
        const templateTypeLabels = Object.freeze({
          perfumes: "Fragancias / Perfumes",
          "body-mist": "Body mist",
          sets: "Sets",
          decants: "Decants",
          "general-products": "Productos generales",
        });
        const availableProductTypes = (page.productTypes ?? []).map(item => {
          const template = productTemplates.find(candidate => String(candidate.id) === String(item.id));
          return {
            id: String(item.id),
            label: templateTypeLabels[item.id] || String(template?.name ?? item.id).trim(),
            count: Number(item.count ?? 0),
          };
        }).filter(item => item.id && item.label && item.count > 0);
        const categoryFilter = String(filters.category ?? "").trim();
        const categoryLookup = availableCategories.find(category =>
          category.slug === categoryFilter || category.id === categoryFilter);
        const projectedProducts = page.products.map(product => getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug: product.slug || String(product.id),
          photosEnabled: settings.photosEnabled,
          locale,
          productTemplates,
        })).filter(Boolean).map(({ contacts: _contacts, ...product }) => product);
        const promotedProducts = applyProductPromotions(projectedProducts, settings.productPromotions, { categories, now: currentTime });
        const storefront = resolvePublicStorefrontSettings(settings.storefront, currentTime);
        let heroProducts = [];
        if (storefront.heroCarousel.enabled && typeof repository.getPublicProductsByIds === "function") {
          const selectedProducts = await repository.getPublicProductsByIds(storefront.heroCarousel.productIds);
          heroProducts = projectHeroProducts({
            ids: storefront.heroCarousel.productIds, products: selectedProducts,
            categories, fieldDefinitions, photosEnabled: settings.photosEnabled, locale, productTemplates,
          });
        }
        const contactProjection = buildPublicCatalog({
          products: [],
          categories: [],
          contacts,
          fieldDefinitions,
          photosEnabled: settings.photosEnabled,
          locale,
          pageSize: 1,
          productTemplates,
        });
        return {
          products: promotedProducts,
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
          pages: page.pages,
          categories: availableCategories,
          departments: availableDepartments,
          selectedDepartment: selectedDepartment?.id ?? "",
          segments: page.segments,
          productTypes: availableProductTypes,
          selectedProductType: page.selectedProductType ?? "",
          classifications: page.classifications ?? [],
          selectedClassification: page.selectedClassification ?? "",
          families: page.families ?? [],
          selectedFamily: page.selectedFamily ?? "",
          audiences: page.audiences ?? [],
          selectedAudience: page.selectedAudience ?? "",
          collections: [
            ...buildCatalogCollectionIndex({ categories: availableCategories, segments: page.segments, products: projectedProducts }),
            ...(resolvePublicStorefrontSettings(settings.storefront, currentTime).curatedCollections ?? []),
          ],
          search: String(filters.q ?? filters.search ?? "").trim(),
          selectedCategory: categoryLookup?.slug ?? "",
          selectedSegment: page.selectedSegment ?? "",
          selectedCollection: requestedCollection,
          contacts: contactProjection.contacts,
          photosEnabled: Boolean(settings.photosEnabled),
          storefront,
          heroProducts,
        };
      }

      const [products, categories, contacts, fieldDefinitions, settings, productTemplates] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
        typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
      ]);
      const selectedDepartment = CATALOG_DEPARTMENTS.find(item => item.id === String(filters.department ?? "").trim().toLowerCase()) ?? null;
      const requestedCollection = String(filters.collection ?? "").trim();
      const curatedCollection = requestedCollection.startsWith("curated:")
        ? (settings.storefront?.curatedCollections ?? []).find(item => "curated:" + item.id === requestedCollection)
        : null;
      const curatedProductIds = curatedCollection ? new Set(curatedCollection.productIds) : null;
      const departmentCategoryIds = selectedDepartment
        ? new Set(categories.filter(category => category.isActive !== false && category.departmentId === selectedDepartment.id).map(category => String(category.id)))
        : null;
      const filteredProducts = products.filter(product => {
        const categoryId = String(product.catalogCategoryId ?? product.catalog_category_id ?? "");
        if (departmentCategoryIds && !departmentCategoryIds.has(categoryId)) return false;
        if (requestedCollection.startsWith("curated:") && (!curatedProductIds || !curatedProductIds.has(String(product.id)))) return false;
        return true;
      });
      const storefront = resolvePublicStorefrontSettings(settings.storefront, currentTime);
      const heroProducts = storefront.heroCarousel.enabled
        ? projectHeroProducts({
          ids: storefront.heroCarousel.productIds, products: filteredProducts,
          categories, fieldDefinitions, photosEnabled: settings.photosEnabled, locale, productTemplates,
        })
        : [];
      const catalog = buildPublicCatalog({
        products: filteredProducts,
        categories,
        contacts,
        fieldDefinitions,
        filters,
        photosEnabled: settings.photosEnabled,
        locale,
        pageSize,
        productTemplates,
      });
      return {
        ...catalog,
        products: applyProductPromotions(catalog.products, settings.productPromotions, { categories, now: currentTime }),
        departments: catalog.departments ?? [],
        selectedDepartment: selectedDepartment?.id ?? "",
        collections: [
          ...(catalog.collections ?? []),
          ...(resolvePublicStorefrontSettings(settings.storefront, currentTime).curatedCollections ?? []),
        ],
        selectedCollection: requestedCollection,
        storefront,
        heroProducts,
      };
    },

    async getPublicProduct(slug, { locale = "es" } = {}) {
      if (typeof repository.getPublicProductBySlug === "function") {
        const [product, categories, contacts, fieldDefinitions, settings, productTemplates] = await Promise.all([
          repository.getPublicProductBySlug(slug),
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings(),
          typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
        ]);
        const detail = getPublicProductDetail({
          products: product ? [product] : [],
          categories,
          contacts,
          fieldDefinitions,
          slug,
          photosEnabled: settings.photosEnabled,
          locale,
          productTemplates,
        });
        if (!detail) return detail;
        return applyProductPromotions([detail], settings.productPromotions, { categories, now: typeof clock === "function" ? clock() : new Date() })[0];
      }
      const [products, categories, contacts, fieldDefinitions, settings, productTemplates] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
        typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
      ]);
      const detail = getPublicProductDetail({
        products,
        categories,
        contacts,
        fieldDefinitions,
        slug,
        photosEnabled: settings.photosEnabled,
        locale,
        productTemplates,
      });
      if (!detail) return detail;
      return applyProductPromotions([detail], settings.productPromotions, { categories, now: typeof clock === "function" ? clock() : new Date() })[0];
    },


    async saveBusinessContact(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Contact input must be an object");
      const contacts = await repository.listBusinessContacts();
      const existing = input.id ? contacts.find(item => String(item.id) === String(input.id)) : null;
      if (input.id && !existing) throw new TypeError("Business contact not found");
      if (!existing && contacts.length >= 5) throw new TypeError("A maximum of 5 WhatsApp contacts is allowed");
      const label = String(input.label ?? "").trim();
      const phone = String(input.phone ?? "").replace(/\D/gu, "");
      if (!label || label.length > 60) throw new TypeError("Contact label must contain 1 to 60 characters");
      if (phone.length < 8 || phone.length > 15) throw new TypeError("WhatsApp phone must contain 8 to 15 digits including country code");
      if (input.isPrimary !== undefined && typeof input.isPrimary !== "boolean") throw new TypeError("isPrimary must be boolean");
      if (input.showPublic !== undefined && typeof input.showPublic !== "boolean") throw new TypeError("showPublic must be boolean");
      const contact = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        label,
        phone,
        isPrimary: input.isPrimary === true,
        showPublic: input.showPublic !== false,
        sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0 ? input.sortOrder : contacts.length,
      };
      return repository.saveBusinessContact(contact);
    },

    async deleteBusinessContact(contactId) {
      const existing = (await repository.listBusinessContacts()).find(item => String(item.id) === String(contactId));
      if (!existing) return false;
      return repository.deleteBusinessContact(contactId);
    },

    async adviseFragrance(request) {
      const productsPromise = typeof repository.listPublicAdvisorProducts === "function"
        ? repository.listPublicAdvisorProducts()
        : repository.listProducts();
      const [products, categories, fieldDefinitions, settings] = await Promise.all([
        productsPromise,
        repository.listCategories(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      const publicProducts = products.flatMap(product => {
        const slug = typeof product.slug === "string" && product.slug.trim()
          ? product.slug : String(product.id);
        const projected = getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug,
          photosEnabled: settings?.photosEnabled !== false,
          locale: settings?.locale ?? "es",
        });
        if (!projected) return [];
        return [{
          ...projected,
          categoryId: product.categoryId,
          catalogCategoryId: projected.categoryId,
        }];
      });
      return buildFragranceAdvice({
        products: publicProducts,
        categories,
        message: request?.message,
        primaryCurrency: settings?.primaryCurrency ?? "USD",
      });
    },


    async recommendSimilarFragrances(reference) {
      const productsPromise = typeof repository.listPublicAdvisorProducts === "function"
        ? repository.listPublicAdvisorProducts()
        : repository.listProducts();
      const [products, categories, fieldDefinitions, settings] = await Promise.all([
        productsPromise,
        repository.listCategories(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      const publicProducts = products.flatMap(product => {
        const slug = typeof product.slug === "string" && product.slug.trim()
          ? product.slug : String(product.id);
        const projected = getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug,
          photosEnabled: settings?.photosEnabled !== false,
          locale: settings?.locale ?? "es",
        });
        return projected ? [{
          ...projected,
          categoryId: product.categoryId,
          catalogCategoryId: projected.categoryId,
        }] : [];
      });
      return buildSimilarFragranceAlternatives({
        products: publicProducts,
        reference,
        minimumSimilarity: 60,
        limit: 3,
      });
    },

    async updateStorefrontSettings(input) {
      if (typeof repository.saveStorefrontSettings !== "function") {
        throw new Error("Storefront settings persistence is not available");
      }
      const settings = normalizeStorefrontSettings(input);
      const products = await repository.listProducts();
      const productIds = new Set(products.map(product => String(product.id)));
      for (const collection of settings.curatedCollections) {
        for (const productId of collection.productIds) {
          if (!productIds.has(productId)) throw new TypeError("La colección " + collection.name + " contiene un producto que ya no existe");
        }
      }
      return repository.saveStorefrontSettings(settings);
    },

    async updateCatalogSettings(input) {
      if (typeof repository.saveCatalogSettings !== "function") {
        throw new Error("Catalog settings persistence is not available");
      }
      const [currencies, current] = await Promise.all([
        repository.listEnabledCurrencies(),
        repository.getCatalogSettings(),
      ]);
      const settings = normalizeCatalogSettings({
        ...current,
        ...input,
        fragrancePriceRanges: input?.fragrancePriceRanges ?? current?.fragrancePriceRanges,
      }, { enabledCurrencies: currencies });
      return repository.saveCatalogSettings(settings);
    },
    async updateCurrencySettings(input) {
      if (typeof repository.saveCurrencySettings !== "function") throw new Error("Currency settings persistence is not available");
      const currencies = await repository.listEnabledCurrencies();
      return repository.saveCurrencySettings(normalizeCurrencySettings(input,{enabledCurrencies:currencies}));
    },

    ...createCatalogProcurementOperations({
      repository,
      clock,
      idFactory,
      DEFAULT_CURRENCY_SETTINGS,
      resolveCurrencyExchangeRate,
      convertCurrencyMinor,
      PurchaseStateConflictError,
      PurchasePaymentConflictError,
    }),

    async getInventoryIntelligence() {
      if (typeof repository.getInventoryIntelligence !== "function") throw new Error("Inventory intelligence is not available in this repository");
      const settings = await repository.getCatalogSettings();
      return repository.getInventoryIntelligence({ lowStockThreshold: settings?.stockLowThreshold ?? 3 });
    },
    async getInventoryRotation({ days = 30 } = {}) {
      const period = Number(days);
      if (![30, 60, 90].includes(period)) throw new TypeError("El período debe ser de 30, 60 o 90 días");
      if (typeof repository.getInventoryRotation !== "function") throw new Error("Inventory rotation is not available in this repository");
      return repository.getInventoryRotation({ days: period });
    },

    async getAdminBootstrapData() {
      const [products, categories, currencies, fieldDefinitions, settings, contacts, currencySettings, productTemplates] = await Promise.all([
        repository.listProducts(), repository.listCategories(), repository.listEnabledCurrencies(),
        repository.listFieldDefinitions(), repository.getCatalogSettings(), repository.listBusinessContacts(),
        typeof repository.getCurrencySettings==="function" ? repository.getCurrencySettings() : Promise.resolve({...DEFAULT_CURRENCY_SETTINGS}),
        typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
      ]);
      return { products, categories, currencies, fieldDefinitions, productTemplates, settings, contacts, currencySettings };
    },
  });
}

