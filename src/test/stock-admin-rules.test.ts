import { describe, expect, it } from "vitest";
import {
  assertStockDeletable,
  calcMarketAdjustment,
  validateStockSupply,
} from "@/lib/stock-admin-rules";

describe("Admin market changes", () => {
  it("adds a new profit amount to the current price", () => {
    expect(calcMarketAdjustment(120, 100, 100, 5, 0).price).toBe(125);
  });
  it("subtracts a new loss amount from the current price", () => {
    expect(calcMarketAdjustment(125, 100, 100, 0, 10).price).toBe(115);
  });
  it("changes capital while retaining earlier profit and loss", () => {
    expect(calcMarketAdjustment(115, 100, 200, 0, 0)).toEqual({ capital: 200, price: 215 });
  });
  it("does not reapply an earlier adjustment when no new amounts are entered", () => {
    expect(calcMarketAdjustment(115, 100, 100, 0, 0).price).toBe(115);
  });
  it("rejects loss that makes the market price non-positive", () => {
    expect(() => calcMarketAdjustment(100, 100, 100, 0, 100)).toThrow();
  });
  it("allows capital supply edits without taking shares away from investors", () => {
    expect(() => validateStockSupply(100, 100)).not.toThrow();
    expect(() => validateStockSupply(99, 100)).toThrow();
  });
  it("keeps legacy unlimited supply available", () => {
    expect(() => validateStockSupply(0, 500)).not.toThrow();
  });
  it("blocks deletion when financial records exist", () => {
    expect(() => assertStockDeletable(true)).toThrow();
    expect(() => assertStockDeletable(false)).not.toThrow();
  });
});
