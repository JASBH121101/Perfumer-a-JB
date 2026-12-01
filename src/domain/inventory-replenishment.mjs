/**
 * Conservative replenishment estimate based on observed physical sales.
 * The target is 14 days of recent demand; products with no recent sales
 * never receive an automatic purchase suggestion.
 */
export const DEFAULT_REPLENISHMENT_COVERAGE_DAYS = 14;
export const REPLENISHMENT_SALES_PERIOD_DAYS = 30;

export function calculateInventoryReplenishment({
  stock = 0,
  unitsSold = 0,
  salesPeriodDays = REPLENISHMENT_SALES_PERIOD_DAYS,
  targetCoverageDays = DEFAULT_REPLENISHMENT_COVERAGE_DAYS,
} = {}) {
  const stockValue = Number(stock);
  const soldValue = Number(unitsSold);
  const periodValue = Number(salesPeriodDays);
  const coverageValue = Number(targetCoverageDays);

  const currentStock = Number.isFinite(stockValue) && stockValue > 0
    ? Math.floor(stockValue)
    : 0;
  const recentSales = Number.isFinite(soldValue) && soldValue > 0
    ? Math.floor(soldValue)
    : 0;
  const periodDays = Number.isFinite(periodValue) && periodValue > 0
    ? periodValue
    : 0;
  const coverageDays = Number.isFinite(coverageValue) && coverageValue > 0
    ? Math.floor(coverageValue)
    : DEFAULT_REPLENISHMENT_COVERAGE_DAYS;

  // No observed sales or no valid observation window means no buy recommendation.
  if (!recentSales || !periodDays) {
    return { targetStock: 0, suggestedReorder: 0, targetCoverageDays: coverageDays };
  }

  const averageDailySales = recentSales / periodDays;
  const targetStock = Math.ceil(averageDailySales * coverageDays);
  return {
    targetStock,
    suggestedReorder: Math.max(0, targetStock - currentStock),
    targetCoverageDays: coverageDays,
  };
}
