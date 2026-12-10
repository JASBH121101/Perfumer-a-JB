import { normalizeStorefrontSettings, resolvePublicStorefrontSettings } from "../domain/storefront-settings.mjs";
import { normalizeProductTemplateDefinition } from "../domain/product-template-registry.mjs";
import { normalizeCatalogSettings } from "../domain/catalog-settings.mjs";
import { CATALOG_DEPARTMENTS } from "../domain/catalog-departments.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../domain/currency-settings.mjs";
import { buildFragranceAdvice } from "../advisor/fragrance/advisor.mjs";
import { buildCatalogCollectionIndex, resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminProduct,
  updateAdminCategoryStatus,
  updateAdminCategoryDepartment,
  updateAdminProduct,
} from "../engines/admin-engine.mjs";
import {
  buildPublicCatalog,
  getPublicProductDetail,
  getPublicSearchableKeys,
} from "../engines/site-engine.mjs";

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
      const currencyDefinition = (await repository.listEnabledCurrencies()).find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999 ||
          Math.abs(Math.round(amount * precision) / precision - amount) > 1e-8) {
        throw new TypeError("El monto debe ser mayor que cero y válido para " + currency);
      }
      const expenseDate = String(input.expenseDate ?? "").trim();
      const parsedExpenseDate = new Date(expenseDate + "T12:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(expenseDate) ||
          !Number.isFinite(parsedExpenseDate.getTime()) ||
          parsedExpenseDate.toISOString().slice(0, 10) !== expenseDate) {
        throw new TypeError("La fecha del gasto no es válida");
      }
      const paymentMethod = String(input.paymentMethod ?? "other").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) {
        throw new TypeError("Seleccioná un método de pago válido");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = (await repository.listEnabledCurrencies()).find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) {
        throw new TypeError("Configurá una moneda base contable habilitada (NIO o USD)");
      }
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) {
        throw new TypeError("Configurá la tasa vigente 1 USD = C$… antes de registrar gastos en una moneda distinta a la base contable");
      }
      const amountMinor = Math.round(amount * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      return repository.createOperatingExpense({
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        description, category, currency, amountMinor, expenseDate, notes, paymentMethod,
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
        return {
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
        : [{ amount: input.amount, paymentMethod: input.paymentMethod }];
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
        return { amountMinor, tenderAmountMinor, tenderCurrency, exchangeRateToOrder, baseAmountMinor, baseCurrency, exchangeRateToBase, method };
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
          ? categories.filter(category => category.isActive !== false && category.departmentId === selectedDepartment.id).map(category => String(category.id))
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
        const allAvailableCategories = categories
          .filter(category => category.isActive !== false && categoryIdSet.has(String(category.id)))
          .map(category => ({
            id: String(category.id),
            name: String(category.name ?? ""),
            slug: category.slug || String(category.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""),
            departmentId: category.departmentId ?? null,
            templateId: category.templateId ?? category.template_id ?? null,
            sortOrder: Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "es"));
        const activeDepartmentIds = new Set(allAvailableCategories.map(category => category.departmentId).filter(Boolean));
        const availableDepartments = CATALOG_DEPARTMENTS.filter(department => activeDepartmentIds.has(department.id));
        const availableCategories = selectedDepartment
          ? allAvailableCategories.filter(category => category.departmentId === selectedDepartment.id)
          : allAvailableCategories;
        const categoryFilter = String(filters.category ?? "").trim();
        const categoryLookup = availableCategories.find(category =>
          category.slug === categoryFilter || category.id === categoryFilter);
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
        const projectedProducts = page.products.map(product => getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug: product.slug || String(product.id),
          photosEnabled: settings.photosEnabled,
          locale,
          productTemplates,
        })).filter(Boolean).map(({ contacts: _contacts, ...product }) => product);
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
          products: projectedProducts,
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
          pages: page.pages,
          categories: availableCategories,
          departments: availableDepartments,
          selectedDepartment: selectedDepartment?.id ?? "",
          productTypes: availableProductTypes,
          selectedProductType: page.selectedProductType ?? "",
          classifications: page.classifications ?? [],
          selectedClassification: page.selectedClassification ?? "",
          families: page.families ?? [],
          selectedFamily: page.selectedFamily ?? "",
          segments: page.segments,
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
          storefront: resolvePublicStorefrontSettings(settings.storefront, currentTime),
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
        departments: catalog.departments ?? [],
        selectedDepartment: selectedDepartment?.id ?? "",
        collections: [
          ...(catalog.collections ?? []),
          ...(resolvePublicStorefrontSettings(settings.storefront, currentTime).curatedCollections ?? []),
        ],
        selectedCollection: requestedCollection,
        storefront: resolvePublicStorefrontSettings(settings.storefront, currentTime),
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
        return getPublicProductDetail({
          products: product ? [product] : [],
          categories,
          contacts,
          fieldDefinitions,
          slug,
          photosEnabled: settings.photosEnabled,
          locale,
          productTemplates,
        });
      }
      const [products, categories, contacts, fieldDefinitions, settings, productTemplates] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
        typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
      ]);
      return getPublicProductDetail({
        products,
        categories,
        contacts,
        fieldDefinitions,
        slug,
        photosEnabled: settings.photosEnabled,
        locale,
        productTemplates,
      });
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
      const currencies = await repository.listEnabledCurrencies();
      const settings = normalizeCatalogSettings(input, { enabledCurrencies: currencies });
      return repository.saveCatalogSettings(settings);
    },
    async updateCurrencySettings(input) {
      if (typeof repository.saveCurrencySettings !== "function") throw new Error("Currency settings persistence is not available");
      const currencies = await repository.listEnabledCurrencies();
      return repository.saveCurrencySettings(normalizeCurrencySettings(input,{enabledCurrencies:currencies}));
    },

    async listSuppliers() {
      if (typeof repository.listSuppliers !== "function") throw new Error("Supplier directory is not available in this repository");
      return repository.listSuppliers();
    },

    async saveSupplier(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Supplier input must be an object");
      if (typeof repository.listSuppliers !== "function" || typeof repository.saveSupplier !== "function") {
        throw new Error("Supplier persistence is not available in this repository");
      }
      const records = await repository.listSuppliers();
      const id = String(input.id ?? "").trim();
      const existing = id ? records.find(item => String(item.id) === id) : null;
      if (id && !existing) throw new TypeError("El proveedor que intentás editar ya no existe");
      const name = String(input.name ?? "").trim().replace(/\s+/gu, " ");
      if (name.length < 2 || name.length > 140) throw new TypeError("El nombre del proveedor debe contener entre 2 y 140 caracteres");
      const contactName = String(input.contactName ?? "").trim().replace(/\s+/gu, " ");
      if (contactName.length > 120) throw new TypeError("El nombre del contacto admite hasta 120 caracteres");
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
      const country = String(input.country ?? "Nicaragua").trim();
      const city = String(input.city ?? "").trim();
      const supplierType = String(input.supplierType ?? "other").trim().toLowerCase();
      if (!country || country.length > 80 || city.length > 80) throw new TypeError("Revisá el país y la ciudad del proveedor");
      if (!["inspired", "arabic", "designer", "niche", "wholesale", "other"].includes(supplierType)) {
        throw new TypeError("El tipo de proveedor no es válido");
      }
      const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
      if (!(await repository.listEnabledCurrencies()).some(item => item.code === currencyCode)) {
        throw new TypeError("Seleccioná una moneda habilitada");
      }
      const paymentTerms = String(input.paymentTerms ?? "").trim();
      const notes = String(input.notes ?? "").trim();
      if (paymentTerms.length > 120 || notes.length > 500) throw new TypeError("Los términos o las notas superan el límite permitido");
      if (input.isActive !== undefined && typeof input.isActive !== "boolean") throw new TypeError("El estado del proveedor no es válido");
      return repository.saveSupplier({
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        name, contactName, phone, email, country, city, supplierType, currencyCode, paymentTerms, notes,
        isActive: input.isActive === undefined ? (existing?.isActive ?? true) : input.isActive,
      });
    },

    async setSupplierActive(supplierId, isActive) {
      if (typeof isActive !== "boolean") throw new TypeError("El estado del proveedor debe ser verdadero o falso");
      const supplier = (await repository.listSuppliers()).find(item => String(item.id) === String(supplierId));
      if (!supplier) return null;
      return repository.setSupplierActive(supplierId, isActive);
    },

    async getSupplierProfile(supplierId) {
      if (typeof repository.getSupplierProfile !== "function") throw new Error("Supplier profiles are not available in this repository");
      return repository.getSupplierProfile(supplierId);
    },

    async listPurchases({ supplierId = null, limit = 100 } = {}) {
      if (typeof repository.listPurchases !== "function") throw new Error("Purchase history is not available in this repository");
      return repository.listPurchases({ supplierId, limit });
    },

    async listPurchasePayments(orderId) {
      if (typeof repository.listPurchasePayments !== "function") throw new Error("Purchase payment history is not available in this repository");
      const payments = await repository.listPurchasePayments(orderId);
      if (payments === null) throw new TypeError("La compra no existe");
      return payments;
    },

    async createPurchaseOrder(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Purchase order input must be an object");
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) {
        throw new TypeError("La compra debe contener entre 1 y 30 productos");
      }
      const suppliers = await repository.listSuppliers();
      const supplierId = String(input.supplierId ?? "").trim();
      const supplier = suppliers.find(item => item.id === supplierId && item.isActive);
      if (!supplier) throw new TypeError("Seleccioná un proveedor activo");
      const currency = String(input.currency ?? supplier.currencyCode).trim().toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find(item => item.code === currency);
      if (!currencyDefinition || currency !== supplier.currencyCode) {
        throw new TypeError("La moneda de la compra debe coincidir con la moneda habitual del proveedor");
      }

      const currencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["USD", "NIO"].includes(baseCurrency)) {
        throw new TypeError("Configurá una moneda base contable habilitada (USD o NIO)");
      }

      let exchangeRate = 1;
      if (currency !== baseCurrency) {
        const usdToNioRate = Number(currencySettings?.usdToNioRate);
        if (!Number.isFinite(usdToNioRate) || usdToNioRate <= 0) {
          throw new TypeError("Configurá la tasa vigente 1 USD = C$… en Ajustes → Monedas y tasa de cambio antes de registrar compras en otra moneda");
        }
        if (baseCurrency === "NIO" && currency === "USD") exchangeRate = usdToNioRate;
        else if (baseCurrency === "USD" && currency === "NIO") exchangeRate = 1 / usdToNioRate;
        else throw new TypeError("No existe una conversión habilitada entre " + currency + " y " + baseCurrency);
      }
      exchangeRate = Number(exchangeRate.toFixed(10));
      if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) throw new TypeError("La tasa de cambio calculada no es válida");

      const transactionScale = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const baseScale = 10 ** (Number.isInteger(baseCurrencyDefinition.minorUnit) ? baseCurrencyDefinition.minorUnit : 2);
      const amount = (value, field, { optional = false } = {}) => {
        if (optional && (value === undefined || value === null || value === "")) return 0;
        const numeric = Number(value);
        if (!Number.isFinite(numeric) || numeric < 0 || numeric > 999999999 ||
            Math.abs(Math.round(numeric * transactionScale) / transactionScale - numeric) > 1e-8) {
          throw new TypeError(field + " no es válido para " + currency);
        }
        return Math.round(numeric * transactionScale);
      };
      const toBaseMinor = transactionMinor => {
        const converted = Math.round((transactionMinor / transactionScale) * exchangeRate * baseScale + Number.EPSILON);
        if (!Number.isSafeInteger(converted) || converted < 0) throw new TypeError("El costo convertido supera el límite permitido");
        return converted;
      };

      const products = await repository.listProducts();
      const seen = new Set();
      const items = input.items.map(raw => {
        const productId = String(raw?.productId ?? "").trim();
        if (!productId || seen.has(productId)) throw new TypeError("Cada producto debe aparecer una sola vez en la compra");
        seen.add(productId);
        const product = products.find(item => String(item.id) === productId);
        if (!product) throw new TypeError("Uno de los productos de la compra ya no existe");
        const quantity = Number(raw.quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) {
          throw new TypeError("La cantidad de cada producto debe ser un entero entre 1 y 100000");
        }
        const unitCostMinor = amount(raw.unitCost, "Costo unitario");
        const unitCostBaseMinor = toBaseMinor(unitCostMinor);
        const lineTotalMinor = unitCostMinor * quantity;
        const lineTotalBaseMinor = unitCostBaseMinor * quantity;
        if (!Number.isSafeInteger(lineTotalMinor) || !Number.isSafeInteger(lineTotalBaseMinor)) {
          throw new TypeError("El total de una línea de compra supera el límite permitido");
        }
        return {
          id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
          movementId: "stock-purchase-" + String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
          productId, productName: product.name, quantity, unitCostMinor, lineTotalMinor,
          unitCostBaseMinor, lineTotalBaseMinor,
        };
      });
      const subtotalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
      const baseSubtotalMinor = items.reduce((sum, item) => sum + item.lineTotalBaseMinor, 0);
      if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor > 999999999999999 ||
          !Number.isSafeInteger(baseSubtotalMinor) || baseSubtotalMinor > 999999999999999) {
        throw new TypeError("El subtotal convertido de la compra supera el límite permitido");
      }
      const discountMinor = amount(input.discount ?? 0, "Descuento");
      if (discountMinor > subtotalMinor) throw new TypeError("El descuento no puede superar el subtotal");
      const totalMinor = subtotalMinor - discountMinor;
      const baseDiscountMinor = Math.min(baseSubtotalMinor, toBaseMinor(discountMinor));
      const baseTotalMinor = baseSubtotalMinor - baseDiscountMinor;
      const paidMinor = amount(input.initialPayment ?? 0, "Abono inicial");
      if (paidMinor > totalMinor) throw new TypeError("El abono inicial no puede superar el total de la compra");
      const status = String(input.status ?? "received").trim().toLowerCase();
      if (!["reserved", "received"].includes(status)) {
        throw new TypeError("El estado de la compra no es válido. Seleccioná si queda apartada o ya fue recibida.");
      }
      const initialPaymentKind = String(input.initialPaymentKind ?? (status === "reserved" ? "reservation" : "installment")).trim().toLowerCase();
      if (!["reservation", "pickup", "installment"].includes(initialPaymentKind)) {
        throw new TypeError("El concepto del pago inicial no es válido");
      }
      const purchasedAt = String(input.purchasedAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(purchasedAt) ||
          new Date(purchasedAt + "T12:00:00Z").toISOString().slice(0, 10) !== purchasedAt) {
        throw new TypeError("La fecha de compra no es válida");
      }
      const dueDate = String(input.dueDate ?? "").trim();
      if (dueDate && (!/^\d{4}-\d{2}-\d{2}$/u.test(dueDate) ||
          new Date(dueDate + "T12:00:00Z").toISOString().slice(0, 10) !== dueDate ||
          dueDate < purchasedAt)) {
        throw new TypeError("La fecha de vencimiento no puede ser anterior a la compra");
      }
      const invoiceNumber = String(input.invoiceNumber ?? "").trim();
      const notes = String(input.notes ?? "").trim();
      if (invoiceNumber.length > 80 || notes.length > 500) throw new TypeError("La factura o las notas superan el límite permitido");
      const paymentMethod = String(input.paymentMethod ?? "cash").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es válida");
      const id = String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const paymentId = "purchase-payment-" + String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const timestampValue = typeof clock === "function" ? clock() : new Date();
      const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
      return repository.createPurchaseOrder({
        id, supplierId, currency, baseCurrency, exchangeRate, invoiceNumber, subtotalMinor, discountMinor, totalMinor,
        baseSubtotalMinor, baseDiscountMinor, baseTotalMinor,
        paidMinor, balanceMinor: totalMinor - paidMinor, dueDate: dueDate || null, status,
        purchasedAt, notes, items, initialPaymentId: paymentId, paymentMethod, initialPaymentKind, createdAt,
        initialPaymentBaseCurrency: baseCurrency,
        initialPaymentBaseAmountMinor: toBaseMinor(paidMinor),
        initialPaymentExchangeRateToBase: exchangeRate,
        movementReason: invoiceNumber ? "Entrada por compra · Factura " + invoiceNumber : "Entrada por compra",
      });
    },

    async receivePurchaseOrder(orderId, input = {}) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Los datos de recepción no son válidos");
      }
      const id = String(orderId ?? "").trim();
      if (!id) throw new TypeError("El identificador de la compra no es válido");
      const order = (await repository.listPurchases({ limit: 200 }))
        .find(item => String(item.id) === id);
      if (!order) return null;
      if (order.status !== "reserved") throw new PurchaseStateConflictError();

      const timestampValue = typeof clock === "function" ? clock() : new Date();
      const clockDate = timestampValue instanceof Date ? timestampValue : new Date(timestampValue);
      if (!Number.isFinite(clockDate.getTime())) throw new Error("The application clock returned an invalid date");
      const receivedAt = String(input.receivedAt ?? clockDate.toISOString().slice(0, 10)).trim();
      const receivedDate = /^\d{4}-\d{2}-\d{2}$/u.test(receivedAt)
        ? new Date(receivedAt + "T12:00:00Z")
        : null;
      if (!receivedDate || !Number.isFinite(receivedDate.getTime()) ||
          receivedDate.toISOString().slice(0, 10) !== receivedAt) {
        throw new TypeError("La fecha de recepción no es válida");
      }
      if (receivedAt < String(order.purchasedAt ?? "")) {
        throw new TypeError("La fecha de recepción no puede ser anterior a la fecha de compra");
      }
      if (!Array.isArray(order.items) || order.items.length === 0 ||
          order.items.some(item => !item.id || !item.productId || !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
        throw new TypeError("La compra no tiene un detalle de productos válido para recibir");
      }
      if (typeof repository.receivePurchaseOrder !== "function") {
        throw new Error("Purchase receiving is not available in this repository");
      }
      const movements = order.items.map(item => ({
        purchaseItemId: String(item.id),
        movementId: "stock-purchase-receipt-" + String(
          typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID(),
        ),
      }));
      const received = await repository.receivePurchaseOrder(id, {
        receivedAt,
        movements,
        movementReason: order.invoiceNumber
          ? "Recepción de apartado · Factura " + order.invoiceNumber
          : "Recepción de apartado",
      });
      if (!received) throw new PurchaseStateConflictError();
      return received;
    },

    async registerPurchasePayment(orderId, input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Purchase payment input must be an object");
      const order = (await repository.listPurchases({ limit: 200 })).find(item => String(item.id) === String(orderId));
      if (!order) throw new TypeError("La compra no existe");
      if (Number(order.balance) <= 0) throw new TypeError("La compra ya está pagada");
      const currency = String(order.currency).toUpperCase();
      const enabledCurrencies = await repository.listEnabledCurrencies();
      const currencyDefinition = enabledCurrencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("La moneda de la compra ya no está habilitada");
      const precision = 10 ** (currencyDefinition.minorUnit ?? 2);
      const numeric = Number(input.amount);
      if (!Number.isFinite(numeric) || numeric <= 0 || numeric > order.balance ||
          Math.abs(Math.round(numeric * precision) / precision - numeric) > 1e-8) {
        throw new TypeError("El abono debe ser mayor que cero y no superar el saldo de " + currency);
      }
      const paymentMethod = String(input.paymentMethod ?? "cash").trim().toLowerCase();
      if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es válida");
      const paymentKind = String(input.paymentKind ?? "installment").trim().toLowerCase();
      if (!["reservation", "pickup", "installment"].includes(paymentKind)) throw new TypeError("El concepto del abono no es válido");
      const paidAt = String(input.paidAt ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) ||
          new Date(paidAt + "T12:00:00Z").toISOString().slice(0, 10) !== paidAt) {
        throw new TypeError("La fecha del abono no es válida");
      }
      const currencySettings = typeof repository.getCurrencySettings === "function"
        ? await repository.getCurrencySettings()
        : DEFAULT_CURRENCY_SETTINGS;
      const baseCurrency = String(currencySettings?.baseCurrency ?? DEFAULT_CURRENCY_SETTINGS.baseCurrency).trim().toUpperCase();
      const baseCurrencyDefinition = enabledCurrencies.find(item => item.code === baseCurrency);
      if (!baseCurrencyDefinition || !["NIO", "USD"].includes(baseCurrency)) {
        throw new TypeError("Configurá una moneda base contable habilitada (NIO o USD)");
      }
      const exchangeRateToBase = resolveCurrencyExchangeRate(currency, baseCurrency, currencySettings?.usdToNioRate);
      if (exchangeRateToBase === null) {
        throw new TypeError("Configurá la tasa vigente 1 USD = C$… antes de registrar pagos a proveedores en otra moneda");
      }
      const amountMinor = Math.round(numeric * precision);
      const baseAmountMinor = convertCurrencyMinor(amountMinor, currencyDefinition, baseCurrencyDefinition, exchangeRateToBase);
      const result = await repository.registerPurchasePayment(orderId, {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        amountMinor, paymentMethod, paymentKind, paidAt, baseCurrency, baseAmountMinor, exchangeRateToBase,
      });
      if (!result) throw new PurchasePaymentConflictError();
      return result;
    },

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

