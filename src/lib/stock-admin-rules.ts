export function validateStockSupply(totalShares: number, heldShares: number) {
  if (!Number.isSafeInteger(totalShares) || totalShares < 0) {
    throw new Error("Total shares must be a non-negative whole number");
  }
  if (totalShares > 0 && totalShares < heldShares) {
    throw new Error("Total shares cannot be less than investors currently hold");
  }
}

export function assertStockDeletable(hasInvestorRecords: boolean) {
  if (hasInvestorRecords) {
    throw new Error(
      "This market has investor or payment records. Close it instead to preserve history and settle holdings.",
    );
  }
}

export function calcMarketAdjustment(
  currentPrice: number,
  currentCapital: number,
  newCapital: number,
  profit: number,
  loss: number,
) {
  if (
    ![currentPrice, currentCapital, newCapital, profit, loss].every(Number.isFinite) ||
    currentPrice <= 0 ||
    currentCapital <= 0 ||
    newCapital <= 0 ||
    profit < 0 ||
    loss < 0
  ) {
    throw new Error("Enter positive capital and non-negative profit/loss amounts");
  }
  const price = Number((currentPrice + newCapital - currentCapital + profit - loss).toFixed(2));
  if (price <= 0 || price > 10_000_000)
    throw new Error("Resulting market price must be between 0.01 and 10,000,000 BDT");
  return { capital: Number(newCapital.toFixed(2)), price };
}
