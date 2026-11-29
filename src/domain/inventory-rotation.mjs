/**
 * Unit-based turnover: sold units divided by time-weighted average on-hand units.
 * Currency is deliberately excluded so different currencies are never combined.
 */
export function calculateInventoryRotationMetrics({ unitsSold = 0, averageStockUnits = 0, periodDays = 30 } = {}) {
  const soldValue = Number(unitsSold), stockValue = Number(averageStockUnits), daysValue = Number(periodDays);
  const sold = Number.isFinite(soldValue) && soldValue >= 0 ? soldValue : 0;
  const stock = Number.isFinite(stockValue) && stockValue >= 0 ? stockValue : 0;
  const days = Number.isFinite(daysValue) && daysValue > 0 ? daysValue : 0;
  if (!days) return { rotationRate: null, daysPerTurn: null, status: "insufficient_history" };
  if (!stock) return { rotationRate: null, daysPerTurn: null, status: sold ? "unavailable" : "no_stock" };
  if (!sold) return { rotationRate: 0, daysPerTurn: null, status: "no_sales" };
  const rate = sold / stock;
  return {
    rotationRate: Math.round(rate * 100) / 100,
    daysPerTurn: Math.round((days / rate) * 10) / 10,
    status: rate >= 1 ? "high" : rate >= 0.5 ? "moderate" : "low",
  };
}
