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

