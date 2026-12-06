export type InvestmentRow = {
  stockId: string;
  symbol: string;
  sector: string;
  quantity: number;
  invested: number;
  marketValue: number;
  purchases: number;
  sales: number;
  fees: number;
  investors: number;
};

export function groupInvestmentBySector(rows: InvestmentRow[]) {
  const sectors = new Map<
    string,
    {
      sector: string;
      invested: number;
      marketValue: number;
      purchases: number;
      sales: number;
      fees: number;
    }
  >();
  for (const row of rows) {
    const current = sectors.get(row.sector) ?? {
      sector: row.sector,
      invested: 0,
      marketValue: 0,
      purchases: 0,
      sales: 0,
      fees: 0,
    };
    current.invested += row.invested;
    current.marketValue += row.marketValue;
    current.purchases += row.purchases;
    current.sales += row.sales;
    current.fees += row.fees;
    sectors.set(row.sector, current);
  }
  return [...sectors.values()].sort((a, b) => b.invested - a.invested);
}
