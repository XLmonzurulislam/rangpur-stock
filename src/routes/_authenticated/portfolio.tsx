import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { calcHoldingPnL, formatBDT, formatSignedBDT } from "@/lib/format";
import {
  changeMongoPassword,
  getMongoPortfolioData,
  requestMongoFund,
  updateMongoProfile,
} from "@/lib/portfolio.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/portfolio")({
  // Warm the data while the page is opening (and on link hover); the page never waits on it.
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery({
      queryKey: ["portfolio-data"],
      queryFn: () => getMongoPortfolioData(),
    });
  },
  head: () => ({
    meta: [
      { title: "Portfolio — Rangpur Stock" },
      {
        name: "description",
        content: "Track your DSE share holdings, P&L, deposits, withdrawals, and BO profile.",
      },
      { property: "og:title", content: "Portfolio — Rangpur Stock" },
      {
        property: "og:description",
        content: "Track your DSE share holdings, P&L, deposits, withdrawals, and BO profile.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PortfolioPage,
});

function PortfolioPage() {
  const queryClient = useQueryClient();
  const [fundType, setFundType] = useState<"deposit" | "withdraw">("deposit");
  const [fundAmount, setFundAmount] = useState("");
  const [fundMethod, setFundMethod] = useState("bKash");
  const [fundRef, setFundRef] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [boAccount, setBoAccount] = useState("");
  const [nid, setNid] = useState("");
  const [address, setAddress] = useState("");

  const { data: data } = useQuery({
    queryKey: ["portfolio-data"],
    queryFn: () => getMongoPortfolioData(),
  });

  const profile = data?.profile ?? null;
  const wallet = data?.wallet;
  const settings = data?.settings;
  const holdings = useMemo(() => data?.holdings ?? [], [data]);
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const fundRequests = useMemo(() => data?.fundRequests ?? [], [data]);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setBoAccount(profile.bo_account ?? "");
    setNid(profile.nid ?? "");
    setAddress(profile.address ?? "");
  }, [profile]);

  const submitFund = useMutation({
    mutationFn: async () => {
      const amount = Number(fundAmount);
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid positive amount");
      if (!fundRef.trim()) throw new Error("Enter payment reference / account number");
      await requestMongoFund({
        data: { type: fundType, amount, method: fundMethod, reference: fundRef.trim() },
      });
    },
    onSuccess: () => {
      toast.success(`${fundType === "deposit" ? "Deposit" : "Withdrawal"} request submitted`);
      setFundAmount("");
      setFundRef("");
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
      void queryClient.invalidateQueries({ queryKey: ["trade-data"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!profile) throw new Error("Profile not loaded");
      await updateMongoProfile({
        data: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          boAccount: boAccount.trim(),
          nid: nid.trim(),
          address: address.trim(),
        },
      });
    },
    onSuccess: () => {
      toast.success("Profile updated");
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const changePassword = useMutation({
    mutationFn: async () => {
      if (!currentPassword) throw new Error("Enter your current password");
      if (nextPassword.length < 6) throw new Error("New password must be at least 6 characters");
      await changeMongoPassword({ data: { currentPassword, newPassword: nextPassword } });
    },
    onSuccess: () => {
      toast.success("Password changed");
      setCurrentPassword("");
      setNextPassword("");
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const orders = useMemo(() => data?.orders ?? [], [data]);

  const summary = useMemo(() => {
    let invested = 0;
    let marketValue = 0;
    for (const h of holdings) {
      const res = calcHoldingPnL(
        Number(h.quantity),
        Number(h.avg_price),
        Number(h.stocks?.price ?? 0),
      );
      invested += res.cost;
      marketValue += res.marketValue;
    }
    const cash = Number(wallet?.balance ?? 0);
    const unrealized = Number((marketValue - invested).toFixed(2));
    return { cash, invested, marketValue, totalEquity: cash + marketValue, unrealized };
  }, [holdings, wallet]);

  return (
    <AppShell marketOpen={settings?.market_open ?? true}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Investor Portfolio</h1>
          <p className="text-sm text-muted-foreground">
            {profile?.full_name || profile?.email}{" "}
            {profile?.bo_account ? `· BO: ${profile.bo_account}` : ""}
          </p>
        </div>
        <Button asChild>
          <Link to="/trade">Trade Shares</Link>
        </Button>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Available Cash</p>
          <p className="num mt-1 text-xl font-bold sm:text-2xl">{formatBDT(summary.cash)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Holdings Value</p>
          <p className="num mt-1 text-xl font-bold sm:text-2xl">{formatBDT(summary.marketValue)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Total Equity</p>
          <p className="num mt-1 text-xl font-bold sm:text-2xl">{formatBDT(summary.totalEquity)}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Unrealized P&amp;L</p>
          <p
            className={cn(
              "num mt-1 text-xl font-bold sm:text-2xl",
              summary.unrealized > 0 ? "text-gain" : summary.unrealized < 0 ? "text-loss" : "",
            )}
          >
            {formatSignedBDT(summary.unrealized)}
          </p>
        </div>
      </section>

      <Tabs defaultValue="holdings" className="mt-6">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="holdings">Holdings ({holdings.length})</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="funds">Deposit / Withdraw</TabsTrigger>
          <TabsTrigger value="ledger">Transactions</TabsTrigger>
          <TabsTrigger value="profile">BO Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="holdings" className="mt-4">
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Shares</th>
                  <th className="px-4 py-3 text-right">Avg Cost</th>
                  <th className="px-4 py-3 text-right">LTP</th>
                  <th className="px-4 py-3 text-right">Value</th>
                  <th className="px-4 py-3 text-right">P&amp;L</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {holdings.map((h) => {
                  const currentPrice = Number(h.stocks?.price ?? 0);
                  const res = calcHoldingPnL(Number(h.quantity), Number(h.avg_price), currentPrice);
                  return (
                    <tr key={h.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">
                          {h.stocks?.symbol}
                          {h.stocks && !h.stocks.is_active && (
                            <Badge variant="destructive" className="ml-2 text-[10px]">
                              Halted
                            </Badge>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">{h.stocks?.name}</p>
                      </td>
                      <td className="num px-4 py-3 text-right">{h.quantity}</td>
                      <td className="num px-4 py-3 text-right">{formatBDT(h.avg_price)}</td>
                      <td className="num px-4 py-3 text-right">{formatBDT(currentPrice)}</td>
                      <td className="num px-4 py-3 text-right font-medium">
                        {formatBDT(res.marketValue)}
                      </td>
                      <td
                        className={cn(
                          "num px-4 py-3 text-right font-medium",
                          res.pnl > 0
                            ? "text-gain"
                            : res.pnl < 0
                              ? "text-loss"
                              : "text-muted-foreground",
                        )}
                      >
                        {formatSignedBDT(res.pnl)} ({res.pnlPct}%)
                      </td>
                      <td className="px-4 py-3 text-right">
                        {h.stocks?.symbol ? (
                          <Button asChild size="sm" variant="outline">
                            <Link to="/trade" search={{ symbol: h.stocks.symbol }}>
                              Trade
                            </Link>
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {holdings.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      You do not hold any shares yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="orders" className="mt-4">
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Side</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Fee</th>
                  <th className="px-4 py-3 text-right">Profit / Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {new Date(o.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{o.stocks?.symbol ?? "—"}</td>
                    <td
                      className={cn(
                        "px-4 py-2.5 font-semibold uppercase",
                        o.side === "buy" ? "text-gain" : "text-loss",
                      )}
                    >
                      {o.side}
                    </td>
                    <td className="num px-4 py-2.5 text-right">{o.quantity}</td>
                    <td className="num px-4 py-2.5 text-right">{formatBDT(o.price)}</td>
                    <td className="num px-4 py-2.5 text-right">{formatBDT(o.total)}</td>
                    <td className="num px-4 py-2.5 text-right">{formatBDT(o.commission)}</td>
                    <td
                      className={cn(
                        "num px-4 py-2.5 text-right font-medium",
                        o.side !== "sell"
                          ? "text-muted-foreground"
                          : o.realized_pl >= 0
                            ? "text-gain"
                            : "text-loss",
                      )}
                    >
                      {o.side === "sell" ? formatSignedBDT(o.realized_pl) : "—"}
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      No orders yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="funds" className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Request Deposit or Withdrawal</CardTitle>
              <CardDescription>{settings?.deposit_instructions}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={fundType === "deposit" ? "default" : "outline"}
                  onClick={() => setFundType("deposit")}
                >
                  Deposit
                </Button>
                <Button
                  type="button"
                  variant={fundType === "withdraw" ? "default" : "outline"}
                  onClick={() => setFundType("withdraw")}
                >
                  Withdraw
                </Button>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fund-amount">Amount (BDT)</Label>
                <Input
                  id="fund-amount"
                  type="number"
                  min={1}
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  className="num"
                />
                <p className="text-xs text-muted-foreground">
                  Minimum:{" "}
                  {formatBDT(
                    fundType === "deposit"
                      ? settings?.min_deposit
                      : (settings?.min_withdrawal ?? 0),
                  )}
                  {fundType === "withdraw" && settings?.withdrawals_enabled === false
                    ? " · Withdrawals paused"
                    : ""}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={fundMethod} onValueChange={setFundMethod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bKash">bKash</SelectItem>
                    <SelectItem value="Nagad">Nagad</SelectItem>
                    <SelectItem value="Rocket">Rocket</SelectItem>
                    <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fund-ref">
                  {fundType === "deposit"
                    ? "Transaction ID / Sender Number"
                    : "Receiving Account / Mobile Number"}
                </Label>
                <Input
                  id="fund-ref"
                  value={fundRef}
                  onChange={(e) => setFundRef(e.target.value)}
                  placeholder="e.g. TrxID 9X8Y7Z or 017XXXXXXXX"
                />
              </div>
              <Button
                type="button"
                className="w-full"
                disabled={
                  submitFund.isPending ||
                  (fundType === "withdraw" && settings?.withdrawals_enabled === false)
                }
                onClick={() => submitFund.mutate()}
              >
                {submitFund.isPending
                  ? "Submitting..."
                  : `Submit ${fundType === "deposit" ? "Deposit" : "Withdrawal"} Request`}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Fund Requests</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {fundRequests.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-md border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium capitalize">
                      {r.type} · {r.method}
                    </p>
                    <p className="text-xs text-muted-foreground">Ref: {r.reference}</p>
                    {r.admin_note && (
                      <p className="text-xs text-muted-foreground">Note: {r.admin_note}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="num font-semibold">{formatBDT(r.amount)}</p>
                    <Badge
                      variant={
                        r.status === "approved"
                          ? "default"
                          : r.status === "rejected"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {r.status}
                    </Badge>
                  </div>
                </div>
              ))}
              {fundRequests.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No fund requests yet.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger" className="mt-4">
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {transactions.map((t) => {
                  const amt = Number(t.amount);
                  return (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {new Date(t.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className="capitalize">
                          {t.type.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs sm:text-sm">{t.note || "—"}</td>
                      <td
                        className={cn(
                          "num px-4 py-2.5 text-right font-medium",
                          amt >= 0 ? "text-gain" : "text-loss",
                        )}
                      >
                        {formatSignedBDT(amt)}
                      </td>
                      <td className="num px-4 py-2.5 text-right">{formatBDT(t.balance_after)}</td>
                    </tr>
                  );
                })}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      No transactions yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="profile" className="mt-4 space-y-6">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="text-base">Investor &amp; BO Profile</CardTitle>
              <CardDescription>
                Keep your investor identity and BO account details up to date.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="p-name">Full Name</Label>
                <Input id="p-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-phone">Phone</Label>
                  <Input id="p-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-bo">BO Account Number</Label>
                  <Input
                    id="p-bo"
                    value={boAccount}
                    onChange={(e) => setBoAccount(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-nid">NID Number</Label>
                  <Input id="p-nid" value={nid} onChange={(e) => setNid(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-addr">Address</Label>
                  <Input id="p-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
              <Button
                type="button"
                disabled={saveProfile.isPending}
                onClick={() => saveProfile.mutate()}
              >
                {saveProfile.isPending ? "Saving..." : "Save Profile"}
              </Button>
            </CardContent>
          </Card>
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="text-base">Change Password</CardTitle>
              <CardDescription>Your other devices will be signed out.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pw-current">Current Password</Label>
                  <Input
                    id="pw-current"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pw-new">New Password (min 6 chars)</Label>
                  <Input
                    id="pw-new"
                    type="password"
                    autoComplete="new-password"
                    value={nextPassword}
                    onChange={(e) => setNextPassword(e.target.value)}
                  />
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={changePassword.isPending}
                onClick={() => changePassword.mutate()}
              >
                {changePassword.isPending ? "Changing..." : "Change Password"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
