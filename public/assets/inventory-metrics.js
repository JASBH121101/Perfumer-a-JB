/**
 * Pure inventory and unit-economics calculations shared by the Admin UI and tests.
 * Amounts are kept in the product's registered purchase-cost currency so the
 * dashboard never adds incomparable currency values.
 */
export function getProductUnitEconomics(product = {}) {
  const currency = product.purchaseCostCurrencyCode || product.price?.currency || "USD";
  const salePriceValue = product.prices?.[currency]
    ?? (product.price?.currency === currency ? product.price?.amount : 0);
  const rawSalePrice = Number(salePriceValue);
  const rawPurchaseCost = Number(product.purchaseCost);
  const salePrice = Number.isFinite(rawSalePrice) && rawSalePrice >= 0 ? rawSalePrice : 0;
  const purchaseCost = Number.isFinite(rawPurchaseCost) && rawPurchaseCost >= 0 ? rawPurchaseCost : 0;
  const unitProfit = salePrice - purchaseCost;
  return {
    currency,
    salePrice,
    purchaseCost,
    unitProfit,
    grossMargin: salePrice > 0 ? unitProfit / salePrice : null,
  };
}

export function calculateInventorySummary(products = []) {
  const totals = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const rawQuantity = Number(product?.stockQuantity);
    const quantity = Number.isSafeInteger(rawQuantity) && rawQuantity > 0 ? rawQuantity : 0;
    if (quantity === 0) continue;
    const economics = getProductUnitEconomics(product);
    const row = totals.get(economics.currency) || {
      currency: economics.currency,
      investment: 0,
      revenue: 0,
      profit: 0,
      units: 0,
      products: 0,
    };
    row.investment += economics.purchaseCost * quantity;
    row.revenue += economics.salePrice * quantity;
    row.profit += economics.unitProfit * quantity;
    row.units += quantity;
    row.products += 1;
    totals.set(economics.currency, row);
  }
  return [...totals.values()];
}


/**
 * Builds dashboard KPI groups without mixing amounts from different currencies.
 * Each currency receives the same four indicators in a stable display order.
 */
export function buildInventoryKpiGroups(products = []) {
  return calculateInventorySummary(products).map(summary => ({
    currency: summary.currency,
    products: summary.products,
    metrics: [
      { key: "investment", label: "Capital invertido", value: summary.investment, valueType: "money" },
      { key: "units", label: "Unidades en stock", value: summary.units, valueType: "count" },
      { key: "revenue", label: "Valor al vender todo", value: summary.revenue, valueType: "money" },
      { key: "profit", label: "Ganancia bruta potencial", value: summary.profit, valueType: "money" },
    ],
  }));
}


const INVENTORY_TYPE_DEFINITIONS = Object.freeze([
  Object.freeze({ key: "niche", label: "Nicho" }),
  Object.freeze({ key: "arabic", label: "Árabes" }),
  Object.freeze({ key: "designer", label: "Diseñadores" }),
  Object.freeze({ key: "inspiration", label: "Inspiraciones" }),
  Object.freeze({ key: "other", label: "Otros" }),
]);

/**
 * Groups positive stock quantities by the catalog's existing fragrance fields.
 * Inspiration classification takes precedence over commercial family.
 * Unclassified products remain visible in "Otros" so totals never hide stock.
 */
export function buildInventoryTypeBreakdown(products = []) {
  const totals = new Map(INVENTORY_TYPE_DEFINITIONS.map(type => [
    type.key,
    { key: type.key, label: type.label, units: 0, products: 0 },
  ]));
  const normalize = value => String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es");
  let totalUnits = 0;
  let totalProducts = 0;

  for (const product of Array.isArray(products) ? products : []) {
    const rawQuantity = Number(product?.stockQuantity);
    const quantity = Number.isSafeInteger(rawQuantity) && rawQuantity > 0 ? rawQuantity : 0;
    if (quantity === 0) continue;

    const attributes = product?.attributes && typeof product.attributes === "object"
      ? product.attributes
      : {};
    const classification = normalize(attributes.classification);
    const commercialFamily = normalize(attributes.commercialFamily);
    let key = "other";

    if (classification === "inspiracion") key = "inspiration";
    else if (commercialFamily === "nicho") key = "niche";
    else if (commercialFamily === "arabe") key = "arabic";
    else if (commercialFamily === "disenador") key = "designer";

    const row = totals.get(key);
    row.units += quantity;
    row.products += 1;
    totalUnits += quantity;
    totalProducts += 1;
  }

  const segments = INVENTORY_TYPE_DEFINITIONS
    .map(type => totals.get(type.key))
    .filter(type => type.units > 0)
    .map(type => ({
      ...type,
      share: totalUnits > 0 ? type.units / totalUnits : 0,
    }));

  return { totalUnits, totalProducts, segments };
}
