import type { Settings } from "@/lib/app-types";

export function validateTradingControl(settings: Settings, side: "buy" | "sell", quantity: number) {
  if (!settings.market_open) throw new Error("Market is closed");
  if (side === "buy" && settings.buy_enabled === false) throw new Error("Buying is paused");
  if (side === "sell" && settings.sell_enabled === false) throw new Error("Selling is paused");
  if (quantity > (settings.max_order_quantity ?? 1_000_000))
    throw new Error(`Maximum order quantity is ${settings.max_order_quantity}`);
}

export function validateFundControl(
  settings: Settings,
  type: "deposit" | "withdraw",
  amount: number,
) {
  if (type === "deposit" && amount < settings.min_deposit)
    throw new Error(`Minimum deposit is ${settings.min_deposit}`);
  if (type === "withdraw") {
    if (settings.withdrawals_enabled === false) throw new Error("Withdrawals are paused");
    if (amount < (settings.min_withdrawal ?? 0))
      throw new Error(`Minimum withdrawal is ${settings.min_withdrawal}`);
  }
}
