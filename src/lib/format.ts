export function formatBDT(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `৳${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSignedBDT(value: number): string {
  const abs = Math.abs(value);
  const formatted = formatBDT(abs);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

export function calcPriceChange(price: number, prevClose: number) {
  const diff = Number((price - prevClose).toFixed(2));
  const pct = prevClose > 0 ? Number(((diff / prevClose) * 100).toFixed(2)) : 0;
  return { diff, pct };
}

export function calcOrderTotals(price: number, quantity: number, commissionRate: number, side: "buy" | "sell") {
  const qty = Math.max(0, Math.floor(quantity));
  const gross = Number((price * qty).toFixed(2));
  const commission = Number((gross * commissionRate).toFixed(2));
  const net = side === "buy" ? Number((gross + commission).toFixed(2)) : Number((gross - commission).toFixed(2));
  return { gross, commission, net };
}

export function calcHoldingPnL(quantity: number, avgPrice: number, currentPrice: number) {
  const cost = Number((quantity * avgPrice).toFixed(2));
  const marketValue = Number((quantity * currentPrice).toFixed(2));
  const pnl = Number((marketValue - cost).toFixed(2));
  const pnlPct = cost > 0 ? Number(((pnl / cost) * 100).toFixed(2)) : 0;
  return { cost, marketValue, pnl, pnlPct };
}