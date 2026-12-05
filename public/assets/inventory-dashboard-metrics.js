import { getProductUnitEconomics } from "./inventory-economics.js?v=20261205-inventory-economics-v1";

const INVENTORY_TYPE_DEFINITIONS = Object.freeze([
  Object.freeze({ key: "niche", label: "Nicho" }),
  Object.freeze({ key: "arabic", label: "Árabes" }),
  Object.freeze({ key: "designer", label: "Diseñadores" }),
  Object.freeze({ key: "inspiration", label: "Inspiraciones" }),
  Object.freeze({ key: "other", label: "Otros" }),
]);

const INVENTORY_AUDIENCE_DEFINITIONS = Object.freeze([
  Object.freeze({ key: "men", label: "Hombre" }),
  Object.freeze({ key: "women", label: "Mujer" }),
  Object.freeze({ key: "unisex", label: "Unisex" }),
  Object.freeze({ key: "unclassified", label: "Sin clasificar" }),
]);

/**
 * Computes every Admin inventory dashboard summary in one pass over products.
 * This keeps KPI, type, audience, capital and stock-alert views consistent
 * while avoiding repeated scans of the same inventory collection.
 */
export function buildInventoryDashboardMetrics(products = [], lowStockThreshold = 3) {
  const rows = Array.isArray(products) ? products : [];
  const thresholdValue = Number(lowStockThreshold);
  const threshold = Number.isSafeInteger(thresholdValue) && thresholdValue >= 0
    ? thresholdValue
    : 3;
  const normalize = value => String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es");

  const summaryTotals = new Map();
  const typeTotals = new Map(INVENTORY_TYPE_DEFINITIONS.map(type => [
    type.key,
    { key: type.key, label: type.label, units: 0, products: 0 },
  ]));
  const audienceTotals = new Map(INVENTORY_AUDIENCE_DEFINITIONS.map(audience => [
    audience.key,
    { key: audience.key, label: audience.label, units: 0, products: 0 },
  ]));
  const capitalGroups = new Map();
  const alertItems = [];
  let totalUnits = 0;
  let totalStockProducts = 0;
  let publishedCount = 0;
  let draftCount = 0;

  for (const product of rows) {
    if (product?.status === "published") publishedCount += 1;
    if (product?.status === "draft") draftCount += 1;

    const rawQuantity = Number(product?.stockQuantity);
    const quantity = Number.isSafeInteger(rawQuantity) && rawQuantity > 0 ? rawQuantity : 0;
    const alertQuantity = Number.isSafeInteger(rawQuantity) && rawQuantity >= 0 ? rawQuantity : 0;

    if (alertQuantity <= threshold) {
      alertItems.push({
        id: product?.id ?? null,
        name: String(product?.name ?? "Producto sin nombre"),
        categoryId: product?.categoryId ?? null,
        status: alertQuantity === 0 ? "out_of_stock" : "low_stock",
        stockQuantity: alertQuantity,
        threshold,
        isPublished: product?.status === "published",
      });
    }

    if (quantity === 0) continue;

    totalUnits += quantity;
    totalStockProducts += 1;
    const economics = getProductUnitEconomics(product);
    const currency = economics.currency;

    let summary = summaryTotals.get(currency);
    if (!summary) {
      summary = { currency, investment: 0, revenue: 0, profit: 0, units: 0, products: 0 };
      summaryTotals.set(currency, summary);
    }
    summary.investment += economics.purchaseCost * quantity;
    summary.revenue += economics.salePrice * quantity;
    summary.profit += economics.unitProfit * quantity;
    summary.units += quantity;
    summary.products += 1;

    const attributes = product?.attributes && typeof product.attributes === "object"
      ? product.attributes
      : {};
    const classification = normalize(attributes.classification);
    const commercialFamily = normalize(attributes.commercialFamily);
    let typeKey = "other";
    if (classification === "inspiracion") typeKey = "inspiration";
    else if (commercialFamily === "nicho") typeKey = "niche";
    else if (commercialFamily === "arabe") typeKey = "arabic";
    else if (commercialFamily === "disenador") typeKey = "designer";

    const type = typeTotals.get(typeKey);
    type.units += quantity;
    type.products += 1;

    const audience = normalize(attributes.audience ?? product?.audience);
    let audienceKey = "unclassified";
    if (["hombre", "masculino", "varon", "man", "men"].includes(audience)) audienceKey = "men";
    else if (["mujer", "femenino", "woman", "women"].includes(audience)) audienceKey = "women";
    else if (audience === "unisex") audienceKey = "unisex";
    const audienceRow = audienceTotals.get(audienceKey);
    audienceRow.units += quantity;
    audienceRow.products += 1;

    let capitalGroup = capitalGroups.get(currency);
    if (!capitalGroup) {
      capitalGroup = {
        currency,
        totalInvestment: 0,
        totalUnits: 0,
        totalProducts: 0,
        valuedProducts: 0,
        unvaluedProducts: 0,
        unvaluedUnits: 0,
        typeTotals: new Map(INVENTORY_TYPE_DEFINITIONS.map(item => [
          item.key,
          { key: item.key, label: item.label, investment: 0, units: 0, products: 0 },
        ])),
      };
      capitalGroups.set(currency, capitalGroup);
    }
    const capitalType = capitalGroup.typeTotals.get(typeKey);
    capitalType.units += quantity;
    capitalType.products += 1;
    capitalGroup.totalUnits += quantity;
    capitalGroup.totalProducts += 1;

    const investment = economics.purchaseCost * quantity;
    if (economics.purchaseCost > 0 && Number.isFinite(investment) && investment > 0) {
      capitalType.investment += investment;
      capitalGroup.totalInvestment += investment;
      capitalGroup.valuedProducts += 1;
    } else {
      capitalGroup.unvaluedProducts += 1;
      capitalGroup.unvaluedUnits += quantity;
    }
  }

  const kpiGroups = [...summaryTotals.values()].map(summary => ({
    currency: summary.currency,
    products: summary.products,
    metrics: [
      { key: "investment", label: "Capital invertido", value: summary.investment, valueType: "money" },
      { key: "units", label: "Unidades en stock", value: summary.units, valueType: "count" },
      { key: "revenue", label: "Valor al vender todo", value: summary.revenue, valueType: "money" },
      { key: "profit", label: "Ganancia bruta potencial", value: summary.profit, valueType: "money" },
    ],
  }));

  const typeBreakdown = {
    totalUnits,
    totalProducts: totalStockProducts,
    segments: INVENTORY_TYPE_DEFINITIONS
      .map(type => typeTotals.get(type.key))
      .filter(type => type.units > 0)
      .map(type => ({ ...type, share: totalUnits > 0 ? type.units / totalUnits : 0 })),
  };

  const audienceBreakdown = {
    totalUnits,
    totalProducts: totalStockProducts,
    segments: INVENTORY_AUDIENCE_DEFINITIONS
      .map(audience => audienceTotals.get(audience.key))
      .filter(audience => audience.units > 0)
      .map(audience => ({ ...audience, share: totalUnits > 0 ? audience.units / totalUnits : 0 })),
  };

  const capitalByType = [...capitalGroups.values()].map(group => ({
    currency: group.currency,
    totalInvestment: group.totalInvestment,
    totalUnits: group.totalUnits,
    totalProducts: group.totalProducts,
    valuedProducts: group.valuedProducts,
    unvaluedProducts: group.unvaluedProducts,
    unvaluedUnits: group.unvaluedUnits,
    segments: INVENTORY_TYPE_DEFINITIONS
      .map(type => group.typeTotals.get(type.key))
      .filter(type => type.products > 0)
      .map(type => ({
        ...type,
        share: group.totalInvestment > 0 ? type.investment / group.totalInvestment : 0,
      })),
  }));

  alertItems.sort((a, b) => {
    const severity = (a.status === "out_of_stock" ? 0 : 1) - (b.status === "out_of_stock" ? 0 : 1);
    return severity || a.stockQuantity - b.stockQuantity || a.name.localeCompare(b.name, "es");
  });
  const outOfStock = alertItems.reduce((count, item) => count + (item.status === "out_of_stock" ? 1 : 0), 0);
  const stockAlerts = {
    threshold,
    totalAlerts: alertItems.length,
    outOfStock,
    lowStock: alertItems.length - outOfStock,
    items: alertItems,
  };

  return {
    productCount: rows.length,
    publishedCount,
    draftCount,
    kpiGroups,
    typeBreakdown,
    audienceBreakdown,
    capitalByType,
    stockAlerts,
  };
}
