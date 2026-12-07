import type { PayoutSetup } from "@/lib/app-types";

/** Admin grants each permission for one use; a create or edit request spends it. */
export function hasStockPermission(credits: number | null | undefined): boolean {
  return Number(credits ?? 0) >= 1;
}

/**
 * Change to the stock owner's Sell Balance when an investor trades the owner's share.
 * The platform fee is charged to both sides: the buyer pays the share price plus the fee,
 * and the owner receives the share price minus the same fee.
 */
export function calcOwnerBalanceChange(
  side: "buy" | "sell",
  gross: number,
  commission: number,
): number {
  return side === "buy" ? Number((gross - commission).toFixed(2)) : 0;
}

/** Shares still open to buyers; null when the share has no limit. */
export function sharesLeft(totalShares: number | null | undefined, held: number): number | null {
  const total = Number(totalShares ?? 0);
  if (!(total > 0)) return null;
  return Math.max(0, total - held);
}

export function assertSharesLeft(
  totalShares: number | null | undefined,
  held: number,
  quantity: number,
) {
  const left = sharesLeft(totalShares, held);
  if (left !== null && quantity > left)
    throw new Error(left === 0 ? "All shares are sold out" : `Only ${left} shares are left`);
}

export function isPayoutSetupComplete(setup: PayoutSetup | null | undefined): setup is PayoutSetup {
  if (!setup?.method.trim() || !setup.account_number.trim()) return false;
  return setup.method !== "Bank Transfer" || Boolean(setup.bank_name.trim());
}

/** One line the admin reads when paying: where the money goes. */
export function payoutReference(setup: PayoutSetup): string {
  const parts = [setup.account_number, setup.account_name];
  if (setup.method === "Bank Transfer") parts.push(setup.bank_name, setup.branch, setup.routing);
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" · ");
}
