import { calcOrderTotals } from "@/lib/format";

/**
 * What one owner receives when a share is closed: their whole holding is sold
 * at the closing price under the same fee rule as an ordinary sale.
 */
export function calcCloseSettlement(
  price: number,
  quantity: number,
  averagePrice: number,
  commissionRate: number,
) {
  const totals = calcOrderTotals(price, quantity, commissionRate, "sell");
  const realizedPl = Number((totals.net - averagePrice * quantity).toFixed(2));
  return { ...totals, realizedPl };
}
