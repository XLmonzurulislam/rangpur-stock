import { describe, expect, it } from "vitest";
import { calcOrderTotals } from "@/lib/format";
import { validateFundControl, validateTradingControl } from "@/lib/platform-settings";
import { groupInvestmentBySector } from "@/lib/admin-report";
import type { Settings } from "@/lib/app-types";

const settings: Settings = {
  id: 1,
  commission_rate: 0.02,
  market_open: true,
  min_deposit: 500,
  deposit_instructions: "",
  updated_at: "",
  min_withdrawal: 100,
  max_order_quantity: 50,
};
describe("Platform fee policy", () => {
  it("charges the configured percentage on purchases", () => {
    expect(calcOrderTotals(100, 10, settings.commission_rate, "buy")).toEqual({
      gross: 1000,
      commission: 20,
      net: 1020,
    });
  });
  it("deducts the configured percentage from sales", () => {
    expect(calcOrderTotals(100, 10, settings.commission_rate, "sell")).toEqual({
      gross: 1000,
      commission: 20,
      net: 980,
    });
  });
  it("applies admin percentage changes to both sides", () => {
    expect(calcOrderTotals(100, 10, 0.03, "buy").net).toBe(1030);
    expect(calcOrderTotals(100, 10, 0.03, "sell").net).toBe(970);
  });
});
describe("Platform controls", () => {
  it("blocks both sides when the market is closed", () => {
    expect(() => validateTradingControl({ ...settings, market_open: false }, "buy", 1)).toThrow(
      "Market is closed",
    );
    expect(() => validateTradingControl({ ...settings, market_open: false }, "sell", 1)).toThrow(
      "Market is closed",
    );
  });
  it("pauses buys independently", () => {
    expect(() => validateTradingControl({ ...settings, buy_enabled: false }, "buy", 1)).toThrow(
      "Buying is paused",
    );
    expect(() =>
      validateTradingControl({ ...settings, buy_enabled: false }, "sell", 1),
    ).not.toThrow();
  });
  it("pauses sells independently", () => {
    expect(() => validateTradingControl({ ...settings, sell_enabled: false }, "sell", 1)).toThrow(
      "Selling is paused",
    );
    expect(() =>
      validateTradingControl({ ...settings, sell_enabled: false }, "buy", 1),
    ).not.toThrow();
  });
  it("enforces the configured order quantity boundary", () => {
    expect(() => validateTradingControl(settings, "buy", 50)).not.toThrow();
    expect(() => validateTradingControl(settings, "buy", 51)).toThrow(
      "Maximum order quantity is 50",
    );
  });
  it("preserves the existing minimum deposit", () => {
    expect(() => validateFundControl(settings, "deposit", 499)).toThrow("Minimum deposit is 500");
    expect(() => validateFundControl(settings, "deposit", 500)).not.toThrow();
  });
  it("enforces minimum withdrawal", () => {
    expect(() => validateFundControl(settings, "withdraw", 99)).toThrow(
      "Minimum withdrawal is 100",
    );
    expect(() => validateFundControl(settings, "withdraw", 100)).not.toThrow();
  });
  it("blocks new withdrawals when paused", () => {
    expect(() =>
      validateFundControl({ ...settings, withdrawals_enabled: false }, "withdraw", 500),
    ).toThrow("Withdrawals are paused");
    expect(() =>
      validateFundControl({ ...settings, withdrawals_enabled: false }, "deposit", 500),
    ).not.toThrow();
  });
});
describe("Investment reporting", () => {
  it("includes every stock in sector investment and separates cost, value and turnover", () => {
    const rows = Array.from({ length: 501 }, (_, i) => ({
      stockId: String(i),
      symbol: String(i),
      sector: "Banks",
      quantity: 1,
      invested: 100,
      marketValue: 120,
      purchases: 200,
      sales: 50,
      fees: 5,
      investors: 1,
    }));
    expect(groupInvestmentBySector(rows)).toEqual([
      {
        sector: "Banks",
        invested: 50100,
        marketValue: 60120,
        purchases: 100200,
        sales: 25050,
        fees: 2505,
      },
    ]);
  });
});
