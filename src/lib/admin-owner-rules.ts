export function assertOwnerAdmin(isAdmin: boolean) {
  if (!isAdmin) throw new Error("Admin access required");
}
export function assertPending(status: unknown) {
  if (status !== "pending") throw new Error("Request not pending");
}
export function payoutRefund(type: unknown, approve: boolean, amount: number): number {
  return type === "payout" && !approve ? amount : 0;
}
