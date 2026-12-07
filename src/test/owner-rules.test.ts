import { describe, expect, it } from "vitest";
import type { Stock } from "@/lib/app-types";
import { calcOrderTotals } from "@/lib/format";
import { sortStocks } from "@/lib/market-sort";
import {
  assertSharesLeft,
  calcOwnerBalanceChange,
  hasStockPermission,
  isPayoutSetupComplete,
  payoutReference,
  sharesLeft,
} from "@/lib/owner-rules";

describe("stock owner rules", () => {
  it("allows a create or edit only while a one-time permission is unused", () => {
    expect(hasStockPermission(1)).toBe(true);
    expect(hasStockPermission(0)).toBe(false);
    expect(hasStockPermission(undefined)).toBe(false);
  });

  it("pays the owner the full share price and keeps the fee with the site", () => {
    const totals = calcOrderTotals(100, 50, 0.02, "buy");
    expect(totals.net).toBe(5100);
    expect(calcOwnerBalanceChange("buy", totals.gross)).toBe(5000);
    expect(totals.net - calcOwnerBalanceChange("buy", totals.gross)).toBe(totals.commission);
  });

  it("leaves the owner's balance unchanged when an investor sells", () => {
    expect(calcOwnerBalanceChange("sell", 5000)).toBe(0);
  });

  it("stops buyers at the number of shares the owner listed", () => {
    expect(sharesLeft(1000, 990)).toBe(10);
    expect(() => assertSharesLeft(1000, 990, 10)).not.toThrow();
    expect(() => assertSharesLeft(1000, 990, 11)).toThrow("Only 10 shares are left");
    expect(() => assertSharesLeft(1000, 1000, 1)).toThrow("All shares are sold out");
  });

  it("puts no limit on shares listed without a total", () => {
    expect(sharesLeft(0, 5_000_000)).toBeNull();
    expect(() => assertSharesLeft(undefined, 5_000_000, 1_000)).not.toThrow();
  });

  it("needs a method and account number before a payout, plus a bank name for bank transfer", () => {
    const base = { account_name: "", bank_name: "", branch: "", routing: "" };
    expect(isPayoutSetupComplete(null)).toBe(false);
    expect(isPayoutSetupComplete({ ...base, method: "bKash", account_number: "" })).toBe(false);
    expect(isPayoutSetupComplete({ ...base, method: "bKash", account_number: "017" })).toBe(true);
    expect(isPayoutSetupComplete({ ...base, method: "Bank Transfer", account_number: "1" })).toBe(
      false,
    );
    expect(
      payoutReference({
        method: "Bank Transfer",
        account_number: "123",
        account_name: "Rahim",
        bank_name: "Sonali",
        branch: "",
        routing: "0101",
      }),
    ).toBe("123 · Rahim · Sonali · 0101");
  });
});

describe("market sorting", () => {
  const stock = (symbol: string, price: number, prev: number, volume: number): Stock => ({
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
  });
  const rows = [stock("B", 50, 40, 100), stock("A", 200, 210, 10), stock("C", 10, 10, 900)];
  const order = (sort: Parameters<typeof sortStocks>[1]) =>
    sortStocks(rows, sort).map((s) => s.symbol);

  it("orders by each choice", () => {
    expect(order("symbol")).toEqual(["A", "B", "C"]);
    expect(order("gainers")).toEqual(["B", "C", "A"]);
    expect(order("losers")).toEqual(["A", "C", "B"]);
    expect(order("turnover")).toEqual(["C", "B", "A"]);
    expect(order("volume")).toEqual(["C", "B", "A"]);
    expect(order("price_desc")).toEqual(["A", "B", "C"]);
    expect(order("price_asc")).toEqual(["C", "B", "A"]);
  });
});
