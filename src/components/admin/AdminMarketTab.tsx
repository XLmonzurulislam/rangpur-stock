import { Link } from "@tanstack/react-router";
import { AdminStockRequests } from "@/components/admin/AdminStockRequests";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Trash2, Calculator } from "lucide-react";
import { AdminStockEditor } from "@/components/admin/AdminStockEditor";
import { AdminMarketAdjustment } from "@/components/admin/AdminMarketAdjustment";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Announcement, Settings, Stock } from "@/lib/app-types";
import { formatBDT } from "@/lib/format";
import {
  adminAddMongoAnnouncement,
  adminAddMongoStock,
  adminCloseMongoStock,
  adminDeleteMongoAnnouncement,
  adminDeleteMongoStock,
  adminNewMongoTradingDay,
  adminToggleMongoStock,
  adminUpdateMongoPrice,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AdminMarketTabProps {
  stocks: Stock[];
  settings: Settings;
  announcements: Announcement[];
}

export function AdminMarketTab({ stocks, announcements }: AdminMarketTabProps) {
  const queryClient = useQueryClient();
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [editingStock, setEditingStock] = useState<Stock | null>(null);
  const [adjustingStock, setAdjustingStock] = useState<Stock | null>(null);
  const deleteStockFn = useServerFn(adminDeleteMongoStock);
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [sector, setSector] = useState("Bank");
  const [category, setCategory] = useState<"A" | "B" | "N" | "Z">("A");
  const [initPrice, setInitPrice] = useState("");

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
    void queryClient.invalidateQueries({ queryKey: ["public-market"] });
    void queryClient.invalidateQueries({ queryKey: ["trade-data"] });
    void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
  }

  const newTradingDay = useMutation({
    mutationFn: async () => {
      await adminNewMongoTradingDay();
    },
    onSuccess: () => {
      toast.success("New trading session initialized");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addStock = useMutation({
    mutationFn: async () => {
      const p = Number(initPrice);
      if (!symbol.trim() || !name.trim() || !Number.isFinite(p) || p <= 0) {
        throw new Error("Enter symbol, company name, and positive price");
      }
      await adminAddMongoStock({
        data: {
          symbol: symbol.trim(),
          name: name.trim(),
          sector: sector.trim() || "General",
          category,
          price: p,
        },
      });
    },
    onSuccess: () => {
      toast.success("Stock added to market");
      setSymbol("");
      setName("");
      setInitPrice("");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updatePrice = useMutation({
    mutationFn: async ({ id, price }: { id: string; price: number }) => {
      if (!Number.isFinite(price) || price <= 0) throw new Error("Enter a positive price");
      await adminUpdateMongoPrice({ data: { stockId: id, price } });
    },
    onSuccess: () => {
      toast.success("Stock price updated");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleActive = useMutation({
    mutationFn: async (s: Stock) => {
      await adminToggleMongoStock({ data: { stockId: s.id, isActive: !s.is_active } });
    },
    onSuccess: () => {
      toast.success("Stock status updated");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const closeStock = useMutation({
    mutationFn: async (s: Stock) => adminCloseMongoStock({ data: { stockId: s.id } }),
    onSuccess: (result, s) => {
      toast.success(
        `${s.symbol} closed · ${result.sharesSold} shares auto-sold · ${formatBDT(result.paid)} paid to ${result.owners} investor(s)`,
      );
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addAnnouncement = useMutation({
    mutationFn: async () => {
      if (!annTitle.trim()) throw new Error("Enter announcement title");
      await adminAddMongoAnnouncement({ data: { title: annTitle.trim(), body: annBody.trim() } });
    },
    onSuccess: () => {
      toast.success("Announcement posted");
      setAnnTitle("");
      setAnnBody("");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteStock = useMutation({
    mutationFn: (stock: Stock) => deleteStockFn({ data: { stockId: stock.id } }),
    onSuccess: () => {
      toast.success("Market deleted");
      invalidateAll();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteAnnouncement = useMutation({
    mutationFn: async (id: string) => {
      await adminDeleteMongoAnnouncement({ data: { id } });
    },
    onSuccess: () => {
      toast.success("Announcement removed");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <AdminStockRequests onSaved={invalidateAll} />
      {editingStock && (
        <AdminStockEditor
          key={editingStock.id}
          stock={editingStock}
          onClose={() => setEditingStock(null)}
          onSaved={invalidateAll}
        />
      )}
      {adjustingStock && (
        <AdminMarketAdjustment
          key={adjustingStock.id}
          stock={adjustingStock}
          onClose={() => setAdjustingStock(null)}
          onSaved={invalidateAll}
        />
      )}
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add New Stock</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ns-sym">Symbol</Label>
                <Input
                  id="ns-sym"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="e.g. MARICO"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ns-price">Initial LTP (BDT)</Label>
                <Input
                  id="ns-price"
                  type="number"
                  step="0.1"
                  value={initPrice}
                  onChange={(e) => setInitPrice(e.target.value)}
                  className="num"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ns-name">Company Name</Label>
              <Input
                id="ns-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Marico Bangladesh Ltd."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ns-sec">Sector</Label>
                <Input id="ns-sec" value={sector} onChange={(e) => setSector(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Category A</SelectItem>
                    <SelectItem value="B">Category B</SelectItem>
                    <SelectItem value="N">Category N</SelectItem>
                    <SelectItem value="Z">Category Z</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              className="w-full"
              onClick={() => addStock.mutate()}
              disabled={addStock.isPending}
            >
              Add Instrument
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Live Stock Price Manager ({stocks.length})</CardTitle>
            <Button
              variant="outline"
              onClick={() => {
                if (window.confirm("Start a new trading day? Daily prices and volume will reset."))
                  newTradingDay.mutate();
              }}
              disabled={newTradingDay.isPending}
            >
              New trading day
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto px-0">
          <table className="w-full text-left text-sm">
            <thead className="border-y bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Symbol</th>
                <th className="px-4 py-2.5 text-right">Current LTP</th>
                <th className="px-4 py-2.5">New Price (BDT)</th>
                <th className="px-4 py-2.5 text-right">Status</th>
                <th className="px-4 py-2.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {stocks.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5">
                    <Link to="/admin/market/$stockId" params={{ stockId: s.id }} className="font-semibold text-primary hover:underline">{s.symbol}</Link>
                    <p className="text-xs text-muted-foreground">{s.name}</p>
                  </td>
                  <td className="num px-4 py-2.5 text-right font-semibold">{formatBDT(s.price)}</td>
                  <td className="px-4 py-2.5">
                    <div className={s.is_closed ? "hidden" : "flex max-w-[220px] gap-1.5"}>
                      <Input
                        type="number"
                        step="0.1"
                        placeholder={String(s.price)}
                        value={priceDrafts[s.id] ?? ""}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                        }
                        className="num h-8"
                      />
                      <Button
                        size="sm"
                        onClick={() =>
                          updatePrice.mutate({
                            id: s.id,
                            price: Number(priceDrafts[s.id] ?? s.price),
                          })
                        }
                      >
                        Set
                      </Button>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {s.is_closed ? (
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        Closed
                      </span>
                    ) : (
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => toggleActive.mutate(s)}>
                          {s.is_active ? "Active" : "Halted"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={closeStock.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Close ${s.symbol}? Every investor's ${s.symbol} shares will be sold automatically at ${formatBDT(s.price)} and the money added to their balance. This cannot be undone.`,
                              )
                            )
                              closeStock.mutate(s);
                          }}
                        >
                          Close
                        </Button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={`Capital and profit/loss for ${s.symbol}`}
                        title="Capital & profit/loss"
                        disabled={s.is_closed}
                        onClick={() => setAdjustingStock(s)}
                      >
                        <Calculator className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={`Edit ${s.symbol}`}
                        title={`Edit ${s.symbol}`}
                        disabled={s.is_closed}
                        onClick={() => setEditingStock(s)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="destructive"
                        aria-label={`Delete ${s.symbol}`}
                        title={`Delete ${s.symbol}`}
                        disabled={deleteStock.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete ${s.symbol} permanently? Markets with investor or payment records cannot be deleted; use Close instead.`,
                            )
                          )
                            deleteStock.mutate(s);
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Market Announcements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Notice title..."
            />
            <Input
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Details (optional)..."
            />
            <Button onClick={() => addAnnouncement.mutate()} disabled={addAnnouncement.isPending}>
              Publish Notice
            </Button>
          </div>
          <div className="space-y-2">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{a.title}</p>
                  {a.body && <p className="text-xs text-muted-foreground">{a.body}</p>}
                </div>
                <Button size="sm" variant="ghost" onClick={() => deleteAnnouncement.mutate(a.id)}>
                  Delete
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
