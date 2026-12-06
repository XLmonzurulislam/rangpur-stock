import { describe, expect, it } from "vitest";
import { calcCloseSettlement } from "@/lib/share-close";

describe("Closing a share", () => {
  it("sells the owner's whole holding at the closing price with the normal sale fee", () => {
    expect(calcCloseSettlement(120, 50, 100, 0.02)).toEqual({
      gross: 6000,
      commission: 120,
      net: 5880,
      realizedPl: 880,
    });
  });
  it("records a loss when the closing price is below the owner's cost", () => {
    expect(calcCloseSettlement(80, 10, 100, 0).realizedPl).toBe(-200);
  });
});
