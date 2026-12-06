import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Search } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { calcOrderTotals, calcPriceChange, formatBDT } from "@/lib/format";
import { getMongoStockHistory, getMongoTradeData, placeMongoOrder } from "@/lib/trading.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/trade")({
  validateSearch: (search: Record<string, unknown>): { symbol?: string } =>
    typeof search["symbol"] === "string" ? { symbol: search["symbol"] } : {},
  // Warm the data while the page is opening (and on link hover); the page never waits on it.
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery({
      queryKey: ["trade-data"],
      queryFn: () => getMongoTradeData(),
    });
  },
  head: () => ({
    meta: [
      { title: "Trade — Rangpur Stock" },
      {
        name: "description",
        content: "Buy and sell DSE stocks with real-time wallet settlement on Rangpur Stock.",
      },
      { property: "og:title", content: "Trade — Rangpur Stock" },
      {
        property: "og:description",
        content: "Buy and sell DSE stocks with real-time wallet settlement on Rangpur Stock.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradePage,
});

function TradePage() {
  const { symbol: initialSymbol } = Route.useSearch();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [qtyInput, setQtyInput] = useState("10");

  const { data: tradeData } = useQuery({
    queryKey: ["trade-data"],
    queryFn: () => getMongoTradeData(),
  });

  const stocks = useMemo(() => tradeData?.stocks ?? [], [tradeData]);
  const settings = tradeData?.settings;
  const wallet = tradeData?.wallet;
  const holdings = useMemo(() => tradeData?.holdings ?? [], [tradeData]);
  const orders = useMemo(() => tradeData?.orders ?? [], [tradeData]);

  const activeStock = useMemo(() => {
    if (selectedId) {
      const found = stocks.find((s) => s.id === selectedId);
      if (found) return found;
    }
    if (initialSymbol) {
      const found = stocks.find((s) => s.symbol.toUpperCase() === initialSymbol.toUpperCase());
      if (found) return found;
    }
    return stocks[0] ?? null;
  }, [stocks, selectedId, initialSymbol]);

  const { data: history = [] } = useQuery({
    queryKey: ["stock-history", activeStock?.id],
    enabled: Boolean(activeStock?.id),
    queryFn: async () => {
      if (!activeStock?.id) return [];
      const rows = await getMongoStockHistory({ data: { stockId: activeStock.id } });
      return rows.map((row) => ({
        time: new Date(String(row.created_at)).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        price: Number(row.price),
      }));
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      if (!activeStock) throw new Error("Select a stock first");
      const qty = Math.floor(Number(qtyInput));
      if (!Number.isFinite(qty) || qty <= 0)
        throw new Error("Enter a valid positive share quantity");
      await placeMongoOrder({ data: { stockId: activeStock.id, side, quantity: qty } });
    },
    onSuccess: () => {
      toast.success(`${side === "buy" ? "Buy" : "Sell"} order executed`);
      void queryClient.invalidateQueries({ queryKey: ["trade-data"] });
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
      void queryClient.invalidateQueries({ queryKey: ["public-market"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filteredStocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter(
      (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
    );
  }, [stocks, search]);

  const ownedQty = useMemo(() => {
    if (!activeStock) return 0;
    const row = holdings.find((h) => h.stock_id === activeStock.id);
    return Number(row?.quantity ?? 0);
  }, [holdings, activeStock]);

  const balance = Number(wallet?.balance ?? 0);
  const rate = Number(settings?.commission_rate ?? 0.005);
  const qty = Math.max(0, Math.floor(Number(qtyInput) || 0));
  const price = Number(activeStock?.price ?? 0);
  const totals = calcOrderTotals(price, qty, rate, side);
  const change = activeStock
    ? calcPriceChange(price, Number(activeStock.prev_close))
    : { diff: 0, pct: 0 };

  function setMaxQuantity() {
    if (!activeStock || price <= 0) return;
    if (side === "sell") {
      setQtyInput(String(ownedQty));
    } else {
      const maxBuy = Math.floor(balance / (price * (1 + rate)));
      setQtyInput(String(Math.max(0, maxBuy)));
    }
  }

  return (
    <AppShell marketOpen={settings?.market_open ?? true}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">DSE Instruments</CardTitle>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter symbol..."
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="max-h-[420px] space-y-1 overflow-y-auto px-3 pb-3">
            {filteredStocks.map((s) => {
              const c = calcPriceChange(Number(s.price), Number(s.prev_close));
              const selected = activeStock?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors",
                    selected ? "bg-accent text-accent-foreground" : "hover:bg-muted/60",
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {s.symbol}
                      {!s.is_active && (
                        <span className="ml-1.5 text-[10px] font-semibold uppercase text-loss">
                          Halted
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{s.name}</p>
                  </div>
                  <div className="num text-right">
                    <p className="font-semibold">{formatBDT(s.price)}</p>
                    <p
                      className={cn(
                        "text-xs",
                        c.diff > 0
                          ? "text-gain"
                          : c.diff < 0
                            ? "text-loss"
                            : "text-muted-foreground",
                      )}
                    >
                      {c.pct > 0 ? `+${c.pct}%` : `${c.pct}%`}
                    </p>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-8">
          {activeStock && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-2xl font-bold">{activeStock.symbol}</h1>
                      <Badge variant="outline">Cat {activeStock.category}</Badge>
                      <Badge variant="secondary">{activeStock.sector}</Badge>
                      {!activeStock.is_active && <Badge variant="destructive">Halted</Badge>}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{activeStock.name}</p>
                  </div>
                  <div className="num text-right">
                    <p className="text-2xl font-bold">{formatBDT(price)}</p>
                    <p
                      className={cn(
                        "inline-flex items-center gap-0.5 text-sm font-medium",
                        change.diff > 0
                          ? "text-gain"
                          : change.diff < 0
                            ? "text-loss"
                            : "text-muted-foreground",
                      )}
                    >
                      {change.diff > 0 && <ArrowUpRight className="h-4 w-4" />}
                      {change.diff < 0 && <ArrowDownRight className="h-4 w-4" />}
                      {change.diff > 0 ? `+${change.diff.toFixed(2)}` : change.diff.toFixed(2)} (
                      {change.pct}%)
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-y py-3 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-muted-foreground">Open</span>
                    <p className="num font-semibold">{formatBDT(activeStock.open_price)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Prev Close</span>
                    <p className="num font-semibold">{formatBDT(activeStock.prev_close)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Day High / Low</span>
                    <p className="num font-semibold">
                      {Number(activeStock.high).toFixed(2)} / {Number(activeStock.low).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Volume</span>
                    <p className="num font-semibold">
                      {Number(activeStock.volume).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <div className="mt-4 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={history}>
                      <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 11 }} width={55} />
                      <Tooltip formatter={(v: number) => formatBDT(v)} />
                      <Area
                        type="monotone"
                        dataKey="price"
                        stroke="var(--color-primary)"
                        fill="var(--color-accent)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Order Ticket</CardTitle>
                <div className="num text-xs text-muted-foreground">
                  Cash: <strong className="text-foreground">{formatBDT(balance)}</strong> · Owned:{" "}
                  <strong className="text-foreground">{ownedQty} sh</strong>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={side === "buy" ? "default" : "outline"}
                  className={cn(side === "buy" && "bg-gain text-gain-foreground hover:bg-gain/90")}
                  onClick={() => setSide("buy")}
                >
                  Buy {activeStock?.symbol}
                </Button>
                <Button
                  type="button"
                  variant={side === "sell" ? "default" : "outline"}
                  className={cn(side === "sell" && "bg-loss text-loss-foreground hover:bg-loss/90")}
                  onClick={() => setSide("sell")}
                >
                  Sell {activeStock?.symbol}
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="order-qty">Share Quantity</Label>
                  <Input
                    id="order-qty"
                    type="number"
                    min={1}
                    step={1}
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    className="num"
                  />
                  <div className="flex gap-1.5 pt-1">
                    {[10, 50, 100].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setQtyInput(String(preset))}
                      >
                        {preset}
                      </Button>
                    ))}
                    <Button type="button" size="sm" variant="secondary" onClick={setMaxQuantity}>
                      Max
                    </Button>
                  </div>
                </div>

                <div className="num space-y-1.5 rounded-md border bg-muted/40 p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gross Value</span>
                    <span>{formatBDT(totals.gross)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Platform fee ({(rate * 100).toFixed(2)}%)
                    </span>
                    <span>{formatBDT(totals.commission)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-1.5 font-semibold">
                    <span>{side === "buy" ? "Total Debit" : "Net Credit"}</span>
                    <span>{formatBDT(totals.net)}</span>
                  </div>
                </div>
              </div>

              <Button
                type="button"
                className={cn(
                  "w-full",
                  side === "buy"
                    ? "bg-gain text-gain-foreground hover:bg-gain/90"
                    : "bg-loss text-loss-foreground hover:bg-loss/90",
                )}
                disabled={
                  placeOrder.isPending ||
                  !activeStock ||
                  !activeStock.is_active ||
                  qty <= 0 ||
                  settings?.market_open === false ||
                  (side === "buy"
                    ? settings?.buy_enabled === false
                    : settings?.sell_enabled === false) ||
                  qty > (settings?.max_order_quantity ?? 1_000_000)
                }
                onClick={() => placeOrder.mutate()}
              >
                {placeOrder.isPending
                  ? "Executing..."
                  : activeStock && !activeStock.is_active
                    ? `${activeStock.symbol} is halted — trading paused`
                    : `Confirm ${side.toUpperCase()} ${qty} ${activeStock?.symbol ?? ""}`}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Recent Executed Orders</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto px-0">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-y bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2">Stock</th>
                    <th className="px-4 py-2">Side</th>
                    <th className="px-4 py-2 text-right">Qty</th>
                    <th className="px-4 py-2 text-right">Price</th>
                    <th className="px-4 py-2 text-right">Total</th>
                    <th className="px-4 py-2 text-right">Platform fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2 font-medium">{o.stocks?.symbol ?? "—"}</td>
                      <td className="px-4 py-2">
                        <span
                          className={cn(
                            "font-semibold uppercase",
                            o.side === "buy" ? "text-gain" : "text-loss",
                          )}
                        >
                          {o.side}
                        </span>
                      </td>
                      <td className="num px-4 py-2 text-right">{o.quantity}</td>
                      <td className="num px-4 py-2 text-right">{formatBDT(o.price)}</td>
                      <td className="num px-4 py-2 text-right">{formatBDT(o.total)}</td>
                      <td className="num px-4 py-2 text-right">{formatBDT(o.commission)}</td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                        No orders placed yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
