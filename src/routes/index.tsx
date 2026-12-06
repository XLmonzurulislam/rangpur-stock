import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Megaphone, Search, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { publicMarketQueryOptions } from "@/lib/market-queries";
import { calcMarketMovers, type Mover } from "@/lib/market-movers";
import { calcPriceChange, formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicMarketQueryOptions),
  head: () => ({
    meta: [
      { title: "Rangpur Stock — Market Board & Live Trading" },
      {
        name: "description",
        content: "Monitor Dhaka Stock Exchange style share prices, sectors, gainers, and trade equities on Rangpur Stock.",
      },
      { property: "og:title", content: "Rangpur Stock — Market Board & Live Trading" },
      {
        property: "og:description",
        content: "Monitor Dhaka Stock Exchange style share prices, sectors, gainers, and trade equities on Rangpur Stock.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MarketHomePage,
});

function MarketHomePage() {
  const { data } = useSuspenseQuery(publicMarketQueryOptions);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("ALL");
  const [haltedOnly, setHaltedOnly] = useState(false);
  const haltedCount = data.stocks.filter((s) => !s.is_active).length;

  const sectors = useMemo(() => {
    const set = new Set<string>(data.stocks.map((s) => s.sector));
    return ["ALL", ...Array.from(set).sort()];
  }, [data.stocks]);

  const stats = useMemo(() => {
    let gainers = 0;
    let losers = 0;
    let unchanged = 0;
    let totalVol = 0;
    for (const s of data.stocks) {
      const { diff } = calcPriceChange(Number(s.price), Number(s.prev_close));
      if (diff > 0) gainers += 1;
      else if (diff < 0) losers += 1;
      else unchanged += 1;
      totalVol += Number(s.volume ?? 0);
    }
    return { gainers, losers, unchanged, totalVol };
  }, [data.stocks]);

  const movers = useMemo(() => calcMarketMovers(data.stocks), [data.stocks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.stocks.filter((s) => {
      if (haltedOnly && s.is_active) return false;
      if (sector !== "ALL" && s.sector !== sector) return false;
      if (!q) return true;
      return s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
    });
  }, [data.stocks, query, sector, haltedOnly]);

  return (
    <AppShell marketOpen={data.settings.market_open}>
      <section className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Dhaka Stock Exchange Style Trading Desk
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Rangpur Stock Market Board
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time portfolio execution, BO account tracking, and BDT settlement.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/trade">
              <TrendingUp className="h-4 w-4" />
              Start Trading
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/portfolio">My Portfolio</Link>
          </Button>
        </div>
      </section>

      {!data.settings.market_open && (
        <section className="mt-4 rounded-lg border border-loss/40 bg-loss/10 px-4 py-3 text-sm font-medium text-loss">
          Market is closed right now — buying and selling are paused. Prices are shown for viewing only.
        </section>
      )}

      {data.announcements.length > 0 && (
        <section className="mt-4 rounded-lg border bg-accent/60 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">{data.announcements[0]?.title}</p>
              {data.announcements[0]?.body && (
                <p className="text-muted-foreground">{data.announcements[0].body}</p>
              )}
              <Link to="/news" className="inline-block pt-1 text-xs font-medium text-primary hover:underline">
                All news &amp; announcements
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Listed Instruments</p>
          <p className="num mt-1 text-2xl font-semibold">{data.stocks.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Advancers / Decliners</p>
          <p className="num mt-1 text-2xl font-semibold">
            <span className="text-gain">{stats.gainers}</span>
            <span className="mx-1.5 text-muted-foreground">/</span>
            <span className="text-loss">{stats.losers}</span>
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Session Volume</p>
          <p className="num mt-1 text-2xl font-semibold">{stats.totalVol.toLocaleString("en-IN")}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Brokerage Commission</p>
          <p className="num mt-1 text-2xl font-semibold">
            {(Number(data.settings.commission_rate) * 100).toFixed(2)}%
          </p>
        </div>
      </section>

      <section className="mt-5 grid gap-3 lg:grid-cols-3">
        <MoversCard title="Top gainers" rows={movers.gainers} empty="No share is up today." />
        <MoversCard title="Top losers" rows={movers.losers} empty="No share is down today." />
        <MoversCard title="Most traded" rows={movers.mostTraded} empty="No trades yet today." showVolume />
      </section>

      <section className="mt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbol or company..."
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sectors.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSector(sec)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  sector === sec
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {sec}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setHaltedOnly((v) => !v)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                haltedOnly
                  ? "border-loss bg-loss text-white"
                  : "border-loss/40 bg-card text-loss hover:bg-loss/10",
              )}
            >
              Halted ({haltedCount})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Symbol</th>
                <th className="hidden px-4 py-3 md:table-cell">Sector</th>
                <th className="px-4 py-3 text-right">LTP (৳)</th>
                <th className="px-4 py-3 text-right">Change</th>
                <th className="hidden px-4 py-3 text-right sm:table-cell">High / Low</th>
                <th className="hidden px-4 py-3 text-right lg:table-cell">Volume</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((stock) => {
                const price = Number(stock.price);
                const prev = Number(stock.prev_close);
                const { diff, pct } = calcPriceChange(price, prev);
                const isGain = diff > 0;
                const isLoss = diff < 0;
                return (
                  <tr key={stock.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{stock.symbol}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {stock.category}
                        </Badge>
                        {!stock.is_active && (
                          <Badge variant="destructive" className="text-[10px]">
                            Halted
                          </Badge>
                        )}
                      </div>
                      <p className="max-w-[180px] truncate text-xs text-muted-foreground sm:max-w-[260px]">
                        {stock.name}
                      </p>
                    </td>
                    <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                      {stock.sector}
                    </td>
                    <td className="num px-4 py-3 text-right font-semibold">{formatBDT(price)}</td>
                    <td className="num px-4 py-3 text-right">
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-medium",
                          isGain && "bg-gain-soft text-gain",
                          isLoss && "bg-loss-soft text-loss",
                          !isGain && !isLoss && "bg-muted text-muted-foreground",
                        )}
                      >
                        {isGain && <ArrowUpRight className="h-3 w-3" />}
                        {isLoss && <ArrowDownRight className="h-3 w-3" />}
                        {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} ({pct > 0 ? `+${pct}%` : `${pct}%`})
                      </span>
                    </td>
                    <td className="num hidden px-4 py-3 text-right text-xs text-muted-foreground sm:table-cell">
                      {Number(stock.high).toFixed(2)} / {Number(stock.low).toFixed(2)}
                    </td>
                    <td className="num hidden px-4 py-3 text-right text-muted-foreground lg:table-cell">
                      {Number(stock.volume).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant="outline">
                        <Link to="/trade" search={{ symbol: stock.symbol }}>
                          {stock.is_active ? "Trade" : "View"}
                        </Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No matching stocks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

function MoversCard({
  title,
  rows,
  empty,
  showVolume = false,
}: {
  title: string;
  rows: Mover[];
  empty: string;
  showVolume?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y">
          {rows.map(({ stock, pct }) => (
            <li key={stock.id}>
              <Link
                to="/trade"
                search={{ symbol: stock.symbol }}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2 text-sm hover:text-primary"
              >
                <span className="truncate font-medium">{stock.symbol}</span>
                <span className="num text-muted-foreground">{formatBDT(stock.price)}</span>
                {showVolume ? (
                  <span className="num w-20 text-right text-xs text-muted-foreground">
                    {Number(stock.volume).toLocaleString("en-IN")}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "num w-20 text-right text-xs font-medium",
                      pct > 0 ? "text-gain" : "text-loss",
                    )}
                  >
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
