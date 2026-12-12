import { describe, it, expect } from "vitest";
import { assertOwnerAdmin, assertPending, payoutRefund } from "@/lib/admin-owner-rules";
describe("owner admin review", () => {
  it("requires admin access to grant and review stock permissions", () => { expect(() => assertOwnerAdmin(false)).toThrow("Admin access required"); expect(() => assertOwnerAdmin(true)).not.toThrow(); });
  it("only reviews a request once", () => { expect(() => assertPending("pending")).not.toThrow(); expect(() => assertPending("approved")).toThrow(); expect(() => assertPending("rejected")).toThrow(); });
  it("refunds a rejected owner payout into sell balance", () => { expect(payoutRefund("payout", false, 500)).toBe(500); });
  it("does not credit an approved owner payout again", () => { expect(payoutRefund("payout", true, 500)).toBe(0); });
});
