import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import type { getMongoAdminReport } from "@/lib/admin.functions";
import { formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
type Report = Awaited<ReturnType<typeof getMongoAdminReport>>;
function downloadCsv(rows: (string | number)[][], name: string) {
  const quote = (value: string | number) =>
    '"' +
    String(typeof value === "string" && /^[=+@\-]/.test(value) ? "'" + value : value).replaceAll(
      '"',
      '""',
    ) +
    '"';
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + rows.map((row) => row.map(quote).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
export function AdminReports({ report, compact = false }: { report: Report; compact?: boolean }) {
  const [mode, setMode] = useState("stocks");
  const [search, setSearch] = useState("");
  const rows = useMemo(
    () =>
      (mode === "sectors"
        ? report.sectors.map((r) => ({ ...r, name: r.sector }))
        : report.investments.map((r) => ({ ...r, name: r.symbol }))
      ).filter((r) => r.name.toLowerCase().includes(search.toLowerCase())),
    [mode, report, search],
  );
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Investment exposure</h2>
          <p className="text-xs text-muted-foreground">
            DSE · All-time executed trades & current holdings
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadCsv(
              [
                [
                  "Market",
                  "Sector",
                  "Invested cost BDT",
                  "Market value BDT",
                  "Buy turnover BDT",
                  "Sell turnover BDT",
                  "Fee revenue BDT",
                ],
                ...rows.map((r) => [
                  r.name,
                  r.sector,
                  r.invested,
                  r.marketValue,
                  r.purchases,
                  r.sales,
                  r.fees,
                ]),
              ],
              "rangpur-stock-investments.csv",
            )
          }
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={mode} onValueChange={setMode}>
          <TabsList>
            <TabsTrigger value="stocks">By stock</TabsTrigger>
            <TabsTrigger value="sectors">By sector</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-60">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Search investments"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search market or sector"
          />
        </div>
      </div>
      <div className="overflow-x-auto border-y">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
            <tr>
              {[
                "Market / sector",
                "Current invested cost",
                "Market value",
                "Buy turnover",
                "Sell turnover",
                "Fees collected",
              ].map((h, i) => (
                <th key={h} className={i ? "px-4 py-3 text-right" : "px-4 py-3"}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.name} className="hover:bg-muted/30">
                <td className="px-4 py-4">
                  <p className="font-semibold">{row.name}</p>
                  {mode === "stocks" && (
                    <p className="text-xs text-muted-foreground">{row.sector}</p>
                  )}
                </td>
                {[row.invested, row.marketValue, row.purchases, row.sales, row.fees].map((v, i) => (
                  <td key={i} className="num whitespace-nowrap px-4 py-4 text-right text-xs">
                    {formatBDT(v)}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-muted-foreground">
                  No matching investment records
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!compact && (
        <>
          <h2 className="pt-4 text-lg font-semibold">Executed orders · latest 100</h2>
          <div className="overflow-x-auto border-y">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  {[
                    "Date",
                    "Stock",
                    "Investor ID",
                    "Side",
                    "Quantity",
                    "Gross value",
                    "Platform fee",
                  ].map((h) => (
                    <th key={h} className="px-3 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="whitespace-nowrap px-3 py-3 text-xs">
                      {new Date(o.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 font-semibold">{o.symbol}</td>
                    <td className="px-3 text-xs" title={o.userId}>
                      {o.userId.slice(0, 8)}
                    </td>
                    <td className="px-3 uppercase">{o.side}</td>
                    <td className="num px-3">{o.quantity}</td>
                    <td className="num px-3">{formatBDT(o.total)}</td>
                    <td className="num px-3">{formatBDT(o.fee)}</td>
                  </tr>
                ))}
                {!report.recentOrders.length && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-muted-foreground">
                      No executed orders
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
