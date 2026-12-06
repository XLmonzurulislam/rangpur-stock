import { describe, expect, it } from "vitest";
import { calcHoldingPnL, calcOrderTotals, calcPriceChange, formatBDT } from "@/lib/format";

describe("Rangpur Stock trading math", () => {
  it("calculates buy order gross, commission, and net debit", () => {
    const res = calcOrderTotals(250, 10, 0.005, "buy");
    expect(res.gross).toBe(2500);
    expect(res.commission).toBe(12.5);
    expect(res.net).toBe(2512.5);
  });

  it("calculates sell order gross, commission, and net credit", () => {
    const res = calcOrderTotals(250, 10, 0.005, "sell");
    expect(res.gross).toBe(2500);
    expect(res.commission).toBe(12.5);
    expect(res.net).toBe(2487.5);
  });

  it("calculates holding unrealized profit and percentage", () => {
    const res = calcHoldingPnL(100, 200, 220);
    expect(res.cost).toBe(20000);
    expect(res.marketValue).toBe(22000);
    expect(res.pnl).toBe(2000);
    expect(res.pnlPct).toBe(10);
  });

  it("calculates daily price change and formats BDT", () => {
    expect(calcPriceChange(257.3, 255.1)).toEqual({ diff: 2.2, pct: 0.86 });
    expect(formatBDT(1250.5)).toBe("৳1,250.50");
  });
});