export function createMemoryRepository() {
  const state = {
    products: [
      { id: "p1", name: "Fragancia A", categoryId: "perfumes", price: { currency: "NIO", amount: 750 }, prices: { NIO: 750 }, purchaseCost: 550, purchaseCostCurrencyCode: "NIO", stockQuantity: 8, attributes: { availability: "available" } },
      { id: "p2", name: "Fragancia B", categoryId: "perfumes", price: { currency: "NIO", amount: 800 }, prices: { NIO: 800 }, purchaseCost: 550, purchaseCostCurrencyCode: "NIO", stockQuantity: 4, attributes: { availability: "available" } },
      { id: "p3", name: "Body mist", categoryId: "body-mist", price: { currency: "NIO", amount: 500 }, prices: { NIO: 500 }, purchaseCost: 250, purchaseCostCurrencyCode: "NIO", stockQuantity: 3, attributes: { availability: "available" } },
    ],
    customers: [{ id: "c1", fullName: "María López", isActive: true }, { id: "c2", fullName: "Cliente inactivo", isActive: false }],
    orders: [],
    payments: [],
  };
  return {
    state,
    async listProducts() { return structuredClone(state.products); },
    async listCategories() { return []; },
    async listEnabledCurrencies() { return [{ code: "NIO", minorUnit: 2, enabled: true }, { code: "USD", minorUnit: 2, enabled: true }]; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "NIO", photosEnabled: true }; },
    async getCurrencySettings() { return { baseCurrency: "NIO", usdToNioRate: 36.5 }; },
    async listBusinessContacts() { return []; },
    async listCustomers() { return structuredClone(state.customers); },
    async saveSaleOrder(order) { state.orders.push(structuredClone(order)); return structuredClone(order); },
    async getSaleOrder(id) {
      const order = state.orders.find(item => String(item.id) === String(id));
      return order ? { ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor } : null;
    },
    async listSaleOrders({ orderId, customerId, paymentType, limit = 100 } = {}) {
      let orders = state.orders;
      if (orderId) orders = orders.filter(item => String(item.id) === String(orderId));
      if (customerId) orders = orders.filter(item => String(item.customerId) === String(customerId));
      if (paymentType) orders = orders.filter(item => String(item.paymentType) === String(paymentType));
      return orders.slice(0, limit).map(order => ({ ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor }));
    },
    async saveCreditPayment(payment) {
      const order = state.orders.find(item => String(item.id) === String(payment.orderId));
      if (!order || order.paymentType !== "credit" || order.balanceMinor < payment.amountMinor || order.balanceMinor <= 0) return null;
      order.paidMinor += payment.amountMinor;
      order.balanceMinor -= payment.amountMinor;
      if (payment.baseAmountMinor != null) {
        order.baseCurrency ??= payment.baseCurrency;
        order.baseReceivedMinor = Number(order.baseReceivedMinor || 0) + payment.baseAmountMinor;
      }
      state.payments.push(structuredClone(payment));
      return this.getSaleOrder(payment.orderId);
    },
    async saveCreditPayments(payments) {
      const order = state.orders.find(item => String(item.id) === String(payments[0]?.orderId));
      const total = payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      if (!order || order.paymentType !== "credit" || order.balanceMinor < total || order.balanceMinor <= 0) return null;
      order.paidMinor += total;
      order.balanceMinor -= total;
      const baseCurrency = payments[0]?.baseCurrency ?? null;
      const baseAmounts = payments.map(payment => payment.baseAmountMinor);
      if (baseCurrency && baseAmounts.every(Number.isSafeInteger)) {
        if (payments.some(payment => payment.baseCurrency !== baseCurrency)) return null;
        order.baseCurrency ??= baseCurrency;
        order.baseReceivedMinor = Number(order.baseReceivedMinor || 0) + baseAmounts.reduce((sum, amount) => sum + amount, 0);
      }
      state.payments.push(...structuredClone(payments));
      return this.getSaleOrder(payments[0].orderId);
    },
    async listSaleOrderPayments(orderId) {
      const order = state.orders.find(item => String(item.id) === String(orderId));
      const initialRows = Array.isArray(order?.initialPayments)
        ? order.initialPayments
        : (order?.initialPayment ? [order.initialPayment] : []);
      const initial = initialRows.map(payment => ({
        id: payment.id,
        amount: (payment.tenderAmountMinor ?? payment.amountMinor) / 100,
        currency: payment.tenderCurrency ?? order.currency,
        appliedAmount: payment.amountMinor / 100,
        appliedCurrency: order.currency,
        exchangeRateToOrder: payment.exchangeRateToOrder ?? 1,
        baseAmount: payment.baseAmountMinor == null ? null : payment.baseAmountMinor / 100,
        baseCurrency: payment.baseCurrency ?? null,
        exchangeRateToBase: payment.exchangeRateToBase ?? null,
        paymentMethod: payment.method,
        paymentKind: "initial",
        paidAt: payment.paidAt,
      }));
      const later = state.payments.filter(item => String(item.orderId) === String(orderId)).map(item => ({
        id: item.id, amount: (item.tenderAmountMinor ?? item.amountMinor) / 100,
        currency: item.tenderCurrency ?? order.currency,
        appliedAmount: item.amountMinor / 100, appliedCurrency: order.currency,
        exchangeRateToOrder: item.exchangeRateToOrder ?? 1,
        baseAmount: item.baseAmountMinor == null ? null : item.baseAmountMinor / 100,
        baseCurrency: item.baseCurrency ?? null,
        exchangeRateToBase: item.exchangeRateToBase ?? null,
        paymentMethod: item.method, paymentKind: item.paymentKind, paidAt: item.paidAt,
      }));
      return [...later, ...initial];
    },
    async getCreditSummary() { return []; },
  };
}
