import type { Stock } from "@/lib/app-types";
import { calcPriceChange } from "@/lib/format";

export const marketSortOptions = [
  { value: "symbol", label: "Symbol (A–Z)" },
  { value: "gainers", label: "Top gainers" },
  { value: "losers", label: "Top losers" },
  { value: "turnover", label: "Top turnover" },
  { value: "volume", label: "Top volume" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "price_asc", label: "Price: low to high" },
] as const;

export type MarketSort = (typeof marketSortOptions)[number]["value"];

function pct(stock: Stock): number {
  return calcPriceChange(Number(stock.price), Number(stock.prev_close)).pct;
}

/** Turnover is the money traded today: shares traded times the current price. */
export function sortStocks(stocks: readonly Stock[], sort: MarketSort): Stock[] {
  const rows = [...stocks];
  switch (sort) {
    case "gainers":
      return rows.sort((a, b) => pct(b) - pct(a));
    case "losers":
      return rows.sort((a, b) => pct(a) - pct(b));
    case "turnover":
      return rows.sort((a, b) => b.volume * b.price - a.volume * a.price);
    case "volume":
      return rows.sort((a, b) => b.volume - a.volume);
    case "price_desc":
      return rows.sort((a, b) => b.price - a.price);
    case "price_asc":
      return rows.sort((a, b) => a.price - b.price);
    default:
      return rows.sort((a, b) => a.symbol.localeCompare(b.symbol));
  }
}
