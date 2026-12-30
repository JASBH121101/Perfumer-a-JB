/**
 * Supplier and procurement application operations.
 * Methods are composed into createCatalogApplication without changing the public service contract.
 */
export function createCatalogProcurementOperations({
  repository,
  clock,
  idFactory,
  DEFAULT_CURRENCY_SETTINGS,
  resolveCurrencyExchangeRate,
  convertCurrencyMinor,
  PurchaseStateConflictError,
  PurchasePaymentConflictError,
} = {}) {
  return {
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

    async listPurchases({ supplierId = null, limit = 100, pendingOnly = false } = {}) {
      if (typeof repository.listPurchases !== "function") throw new Error("Purchase history is not available in this repository");
      if (typeof pendingOnly !== "boolean") throw new TypeError("El filtro de cuentas pendientes no es válido");
      return repository.listPurchases({ supplierId, limit, pendingOnly });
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

      const status = String(input.status ?? "received").trim().toLowerCase();
      if (!["reserved", "received"].includes(status)) {
        throw new TypeError("El estado de la compra no es válido. Seleccioná si queda apartada o ya fue recibida.");
      }
      const products = await repository.listProducts();
      const seen = new Set();
      const items = input.items.map(raw => {
        const productId = String(raw?.productId ?? "").trim();
        if (productId && seen.has(productId)) throw new TypeError("Cada producto del catálogo debe aparecer una sola vez en la compra");
        if (productId) seen.add(productId);
        const product = productId ? products.find(item => String(item.id) === productId) : null;
        if (productId && !product) throw new TypeError("Uno de los productos de la compra ya no existe");
        const productName = product
          ? String(product.name)
          : String(raw?.productName ?? raw?.name ?? "").trim().replace(/\s+/gu, " ");
        if (!productId && (productName.length < 2 || productName.length > 140)) {
          throw new TypeError("Escribí un nombre provisional de entre 2 y 140 caracteres para el producto nuevo");
        }
        if (!productId && status !== "reserved") {
          throw new TypeError("Los productos nuevos deben quedar pendientes de recepción hasta vincularlos al catálogo");
        }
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
          productId: productId || null, productName, quantity, unitCostMinor, lineTotalMinor,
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
      const bankAccountId = paymentMethod === "transfer" ? (String(input.bankAccountId ?? "").trim() || null) : null;
      if (paymentMethod === "transfer" && paidMinor > 0 && !bankAccountId) throw new TypeError("Seleccioná la cuenta bancaria desde la que se pagó al proveedor");
      if (paymentMethod !== "transfer" && input.bankAccountId) throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria");
      const id = String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const paymentId = "purchase-payment-" + String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID());
      const timestampValue = typeof clock === "function" ? clock() : new Date();
      const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
      return repository.createPurchaseOrder({
        id, supplierId, currency, baseCurrency, exchangeRate, invoiceNumber, subtotalMinor, discountMinor, totalMinor,
        baseSubtotalMinor, baseDiscountMinor, baseTotalMinor,
        paidMinor, balanceMinor: totalMinor - paidMinor, dueDate: dueDate || null, status,
        purchasedAt, notes, items, initialPaymentId: paymentId, paymentMethod, bankAccountId: paidMinor > 0 ? bankAccountId : null, initialPaymentKind, createdAt,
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
      const order = (await repository.listPurchases({ purchaseId: id, limit: 1 }))[0] ?? null;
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
          order.items.some(item => !item.id || !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
        throw new TypeError("La compra no tiene un detalle de productos válido para recibir");
      }
      const unlinkedItems = order.items.filter(item => !String(item.productId ?? "").trim());
      const productLinks = Array.isArray(input.productLinks) ? input.productLinks : [];
      const linkedProducts = new Map();
      if (productLinks.length && !unlinkedItems.length) {
        throw new TypeError("Esta compra no tiene productos pendientes de vincular");
      }
      if (unlinkedItems.length) {
        const unlinkedIds = new Set(unlinkedItems.map(item => String(item.id)));
        const products = await repository.listProducts();
        for (const rawLink of productLinks) {
          const purchaseItemId = String(rawLink?.purchaseItemId ?? "").trim();
          const productId = String(rawLink?.productId ?? "").trim();
          if (!purchaseItemId || !unlinkedIds.has(purchaseItemId) || linkedProducts.has(purchaseItemId)) {
            throw new TypeError("Revisá las asociaciones de productos de la recepción");
          }
          if (!productId || !products.some(product => String(product.id) === productId)) {
            throw new TypeError("Seleccioná un producto válido del catálogo para cada línea nueva");
          }
          linkedProducts.set(purchaseItemId, productId);
        }
        if (linkedProducts.size !== unlinkedItems.length) {
          throw new TypeError("Antes de recibir, vinculá cada producto nuevo con su ficha del catálogo. Si todavía no existe, registralo primero en Catálogo.");
        }
      }
      if (typeof repository.receivePurchaseOrder !== "function") {
        throw new Error("Purchase receiving is not available in this repository");
      }
      const movements = order.items.map(item => ({
        purchaseItemId: String(item.id),
        productId: String(item.productId || linkedProducts.get(String(item.id)) || ""),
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
      const orderIdValue = String(orderId ?? "").trim();
      if (!orderIdValue) throw new TypeError("El identificador de la compra no es válido");
      const order = (await repository.listPurchases({ purchaseId: orderIdValue, limit: 1 }))[0] ?? null;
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
      const bankAccountId = paymentMethod === "transfer" ? (String(input.bankAccountId ?? "").trim() || null) : null;
      if (paymentMethod === "transfer" && !bankAccountId) throw new TypeError("Seleccioná la cuenta bancaria desde la que se pagó al proveedor");
      if (paymentMethod !== "transfer" && input.bankAccountId) throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria");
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
        amountMinor, paymentMethod, bankAccountId, paymentKind, paidAt, baseCurrency, baseAmountMinor, exchangeRateToBase,
      });
      if (!result) throw new PurchasePaymentConflictError();
      return result;
    },
  };
}
