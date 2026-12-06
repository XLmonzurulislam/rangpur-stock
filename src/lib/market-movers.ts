import type { Stock } from "@/lib/app-types";
import { calcPriceChange } from "@/lib/format";

export type Mover = { stock: Stock; diff: number; pct: number };

/** Biggest risers, biggest fallers and busiest shares, for the market board. */
export function calcMarketMovers(stocks: Stock[], limit = 5) {
  const rows: Mover[] = stocks.map((stock) => ({
    stock,
    ...calcPriceChange(Number(stock.price), Number(stock.prev_close)),
  }));
  return {
    gainers: rows
      .filter((r) => r.pct > 0)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, limit),
    losers: rows
      .filter((r) => r.pct < 0)
      .sort((a, b) => a.pct - b.pct)
      .slice(0, limit),
    mostTraded: rows
      .filter((r) => Number(r.stock.volume) > 0)
      .sort((a, b) => Number(b.stock.volume) - Number(a.stock.volume))
      .slice(0, limit),
  };
}
