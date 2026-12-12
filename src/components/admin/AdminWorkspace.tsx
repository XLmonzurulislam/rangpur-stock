import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Wallet, Users, Coins, Briefcase, Landmark, Activity } from "lucide-react";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
import { formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { AdminMarketTab } from "@/components/admin/AdminMarketTab";
import { AdminFundsTab } from "@/components/admin/AdminFundsTab";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { AdminReports } from "@/components/admin/AdminReports";
export type AdminView = "overview" | "users" | "market" | "funds" | "reports" | "settings";
const titles = {
  overview: "Platform overview",
  users: "Investors & accounts",
  market: "Market operations",
  funds: "Funds & ledger",
  reports: "Investment reports",
  settings: "Platform settings",
};
export function AdminWorkspace({ view }: { view: AdminView }) {
  const { data } = useSuspenseQuery(adminDataOptions);
  const { data: report } = useSuspenseQuery(adminReportOptions);
  const pending = report.fundTotals
    .filter((f) => f.status === "pending")
    .reduce((sum, r) => sum + r.count, 0);
  const metrics = [
    {
      label: "Total investors",
      value: report.totals.investors.toLocaleString(),
      icon: Users,
      note: `${report.totals.activeInvestors} active accounts`,
    },
    {
      label: "Investor wallet cash",
      value: formatBDT(report.totals.cash),
      icon: Wallet,
      note: "Available balance",
    },
    {
      label: "Current invested cost",
      value: formatBDT(report.totals.invested),
      icon: Briefcase,
      note: "Open holdings · includes buy fees",
    },
    {
      label: "Holdings market value",
      value: formatBDT(report.totals.marketValue),
      icon: Landmark,
      note: "At current stock prices",
    },
    {
      label: "Trading fee revenue",
      value: formatBDT(report.totals.fees),
      icon: Coins,
      note: "All executed order commissions",
    },
    {
      label: "Executed orders",
      value: report.totals.executedOrders.toLocaleString(),
      icon: Activity,
      note: `${report.totals.stocks} listed instruments`,
    },
  ];
  return (
    <div className="min-w-0">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-medium uppercase text-muted-foreground">
            Administration / {view}
          </p>
          <h1 className="text-2xl font-semibold">{titles[view]}</h1>
        </div>
        <span className="rounded-md border bg-card px-3 py-1.5 text-xs">
          Rangpur Stock{" "}
          <span className={data.settings.market_open ? "text-gain" : "text-loss"}>
            ● {data.settings.market_open ? "Open" : "Closed"}
          </span>
        </span>
      </div>
      {view === "overview" && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.label} className="min-w-0 rounded-lg border bg-card p-5">
                <div className="flex justify-between gap-3">
                  <p className="text-sm text-muted-foreground">{m.label}</p>
                  <m.icon className="h-4 w-4 shrink-0 text-primary" />
                </div>
                <p className="num my-3 break-all text-xl font-semibold">{m.value}</p>
                <p className="text-xs text-muted-foreground">{m.note}</p>
              </div>
            ))}
          </div>
          <section className="flex flex-wrap items-center justify-between gap-4 border-y py-5">
            <div>
              <h2 className="font-semibold">{pending} fund requests awaiting review</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pending amount{" "}
                {formatBDT(
                  report.fundTotals
                    .filter((f) => f.status === "pending")
                    .reduce((s, r) => s + r.amount, 0),
                )}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/admin/funds">
                Review requests
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          </section>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { label: "All-time buy turnover", value: report.totals.purchases },
              { label: "All-time sell turnover", value: report.totals.sales },
              { label: "Investor realized P&L", value: report.totals.realizedPl },
            ].map((m) => (
              <div key={m.label}>
                <p className="text-xs text-muted-foreground">{m.label}</p>
                <p className="num mt-2 text-lg font-semibold">{formatBDT(m.value)}</p>
              </div>
            ))}
          </div>
          <AdminReports report={report} compact />
        </div>
      )}
      {view === "users" && (
        <AdminUsersTab
          profiles={data.profiles}
          wallets={data.wallets}
          roles={data.roles}
          stocks={data.stocks}
          holdings={data.holdings}
        />
      )}
      {view === "market" && (
        <AdminMarketTab
          stocks={data.stocks}
          settings={data.settings}
          announcements={data.announcements}
        />
      )}
      {view === "funds" && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            {["deposit", "withdraw"].map((type) => (
              <div key={type} className="border-b pb-4">
                <p className="text-sm capitalize text-muted-foreground">
                  Approved {type}s · all time
                </p>
                <p className="num mt-2 text-xl font-semibold">
                  {formatBDT(
                    report.fundTotals
                      .filter((f) => f.type === type && f.status === "approved")
                      .reduce((s, r) => s + r.amount, 0),
                  )}
                </p>
              </div>
            ))}
          </div>
          <AdminFundsTab
            fundRequests={data.fundRequests}
            transactions={data.transactions}
            profiles={data.profiles}
          />
        </>
      )}
      {view === "reports" && <AdminReports report={report} />}
      {view === "settings" && <AdminSettings settings={data.settings} emailSettings={data.emailSettings} />}
    </div>
  );
}
