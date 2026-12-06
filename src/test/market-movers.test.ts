import { describe, expect, it } from "vitest";
import type { Stock } from "@/lib/app-types";
import { calcMarketMovers } from "@/lib/market-movers";

function stock(symbol: string, price: number, prev: number, volume: number): Stock {
  return {
    id: symbol,
    symbol,
    name: symbol,
    sector: "Bank",
    category: "A",
    price,
    prev_close: prev,
    open_price: prev,
    high: price,
    low: price,
    volume,
    is_active: true,
    created_at: "",
    updated_at: "",
  };
}

describe("market movers", () => {
  const stocks = [
    stock("UP5", 105, 100, 10),
    stock("UP10", 110, 100, 0),
    stock("DOWN2", 98, 100, 500),
    stock("DOWN8", 92, 100, 20),
    stock("FLAT", 100, 100, 0),
  ];

  it("ranks risers and fallers by percentage and leaves unchanged shares out", () => {
    const movers = calcMarketMovers(stocks);
    expect(movers.gainers.map((m) => m.stock.symbol)).toEqual(["UP10", "UP5"]);
    expect(movers.losers.map((m) => m.stock.symbol)).toEqual(["DOWN8", "DOWN2"]);
  });

  it("ranks most traded by volume and skips shares with no trades", () => {
    const movers = calcMarketMovers(stocks, 2);
    expect(movers.mostTraded.map((m) => m.stock.symbol)).toEqual(["DOWN2", "DOWN8"]);
  });
});
