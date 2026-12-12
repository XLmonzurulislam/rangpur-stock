import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { adminSetStockPermission, adminSetNidVerified } from "@/lib/admin-owner.functions";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import { toast } from "sonner";
import type { Holding, Profile, Stock, UserRole, Wallet } from "@/lib/app-types";
import { formatBDT } from "@/lib/format";
import {
  adminAdjustMongoBalance,
  adminAdjustMongoHolding,
  adminResetMongoPassword,
  adminSetMongoRole,
  adminSetMongoUserStatus,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AdminUsersTabProps {
  profiles: Profile[];
  wallets: Wallet[];
  roles: UserRole[];
  stocks: Stock[];
  holdings: Holding[];
}

export function AdminUsersTab({ profiles, wallets, roles, stocks, holdings }: AdminUsersTabProps) {
  const queryClient = useQueryClient();
  const permissionFn = useServerFn(adminSetStockPermission);
  const verifyFn = useServerFn(adminSetNidVerified);
  const permission = useMutation({ mutationFn: (data: { userId: string; type: "create" | "edit"; enabled: boolean }) => permissionFn({ data }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["admin-data"] }); void queryClient.invalidateQueries({ queryKey: ["company-data"] }); toast.success("Stock permission updated"); }, onError: (e: Error) => toast.error(e.message) });
  const verify = useMutation({ mutationFn: (data: { userId: string; verified: boolean }) => verifyFn({ data }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["admin-data"] }); toast.success("NID status updated"); }, onError: (e: Error) => toast.error(e.message) });
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>(profiles[0]?.id ?? "");
  const [adjType, setAdjType] = useState<
    "admin_credit" | "admin_debit" | "profit" | "loss" | "dividend"
  >("admin_credit");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjNote, setAdjNote] = useState("");

  const [stockId, setStockId] = useState<string>(stocks[0]?.id ?? "");
  const [shareDelta, setShareDelta] = useState("");
  const [shareAvg, setShareAvg] = useState("");

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.user_id, Number(w.balance)])),
    [wallets],
  );
  const adminSet = useMemo(
    () => new Set(roles.filter((r) => r.role === "admin").map((r) => r.user_id)),
    [roles],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        (p.email ?? "").toLowerCase().includes(q) ||
        p.full_name.toLowerCase().includes(q) ||
        p.bo_account.toLowerCase().includes(q),
    );
  }, [profiles, query]);

  const activeUser = profiles.find((p) => p.id === selectedUserId) ?? profiles[0] ?? null;
  const userHoldings = useMemo(
    () => holdings.filter((h) => h.user_id === activeUser?.id && Number(h.quantity) > 0),
    [holdings, activeUser?.id],
  );

  const adjustBalance = useMutation({
    mutationFn: async () => {
      if (!activeUser) throw new Error("Select a user");
      const amt = Number(adjAmount);
      if (!Number.isFinite(amt) || amt <= 0) throw new Error("Enter a positive amount");
      await adminAdjustMongoBalance({
        data: {
          userId: activeUser.id,
          amount: amt,
          type: adjType,
          note: adjNote.trim() || `${adjType.replace("_", " ")} by admin`,
        },
      });
    },
    onSuccess: () => {
      toast.success("Balance / Profit adjusted");
      setAdjAmount("");
      setAdjNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
      void queryClient.invalidateQueries({ queryKey: ["trade-data"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const adjustShares = useMutation({
    mutationFn: async () => {
      if (!activeUser || !stockId) throw new Error("Select a user and stock");
      const delta = Math.trunc(Number(shareDelta));
      if (!Number.isFinite(delta) || delta === 0)
        throw new Error("Enter non-zero share quantity (+ to add, - to deduct)");
      const avg = shareAvg.trim() ? Number(shareAvg) : undefined;
      await adminAdjustMongoHolding({
        data: {
          userId: activeUser.id,
          stockId,
          delta,
          ...(avg === undefined ? {} : { averagePrice: avg }),
        },
      });
    },
    onSuccess: () => {
      toast.success("User shares updated");
      setShareDelta("");
      setShareAvg("");
      void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [newPassword, setNewPassword] = useState("");
  const resetPassword = useMutation({
    mutationFn: async () => {
      if (!activeUser) throw new Error("Select a user");
      if (newPassword.length < 6) throw new Error("Password must be at least 6 characters");
      await adminResetMongoPassword({ data: { userId: activeUser.id, newPassword } });
    },
    onSuccess: () => {
      toast.success("New password set. The investor must sign in again.");
      setNewPassword("");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleStatus = useMutation({
    mutationFn: async (user: Profile) => {
      const next = user.status === "active" ? "suspended" : "active";
      await adminSetMongoUserStatus({ data: { userId: user.id, status: next } });
    },
    onSuccess: () => {
      toast.success("Account status updated");
      void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleAdmin = useMutation({
    mutationFn: async (user: Profile) => {
      const isAdm = adminSet.has(user.id);
      await adminSetMongoRole({ data: { userId: user.id, makeAdmin: !isAdm } });
    },
    onSuccess: () => {
      toast.success("Role updated");
      void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Investors ({profiles.length})</CardTitle>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search email, name, BO..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="max-h-[540px] space-y-2 overflow-y-auto">
          {filtered.map((p) => {
            const bal = walletMap.get(p.id) ?? 0;
            const isAdm = adminSet.has(p.id);
            const selected = activeUser?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedUserId(p.id)}
                className={`cursor-pointer rounded-md border p-3 text-sm transition-colors ${selected ? "border-primary bg-accent/50" : "hover:bg-muted/40"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.full_name || p.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                    {p.bo_account && (
                      <p className="num text-xs text-muted-foreground">BO: {p.bo_account}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="num font-semibold">{formatBDT(bal)}</p>
                    <div className="mt-1 flex justify-end gap-1">
                      {isAdm && <Badge>Admin</Badge>}
                      <Badge variant={p.status === "active" ? "secondary" : "destructive"}>
                        {p.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="space-y-4 lg:col-span-6">
        {activeUser ? (
          <>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    {activeUser.full_name || activeUser.email}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStatus.mutate(activeUser)}
                    >
                      {activeUser.status === "active" ? "Suspend" : "Activate"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAdmin.mutate(activeUser)}
                    >
                      {adminSet.has(activeUser.id) ? "Revoke Admin" : "Make Admin"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="num">
                  Current Cash: <strong>{formatBDT(walletMap.get(activeUser.id) ?? 0)}</strong>
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Adjustment Type</Label>
                    <Select value={adjType} onValueChange={(v) => setAdjType(v as typeof adjType)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin_credit">Balance Add (+)</SelectItem>
                        <SelectItem value="admin_debit">Balance Deduct (-)</SelectItem>
                        <SelectItem value="profit">Profit Add (+)</SelectItem>
                        <SelectItem value="loss">Loss Deduct (-)</SelectItem>
                        <SelectItem value="dividend">Dividend Credit (+)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="adj-amt">Amount (BDT)</Label>
                    <Input
                      id="adj-amt"
                      type="number"
                      min={1}
                      value={adjAmount}
                      onChange={(e) => setAdjAmount(e.target.value)}
                      className="num"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adj-note">Ledger Note</Label>
                  <Input
                    id="adj-note"
                    value={adjNote}
                    onChange={(e) => setAdjNote(e.target.value)}
                    placeholder="Reason for adjustment..."
                  />
                </div>
                <Button
                  className="w-full"
                  disabled={adjustBalance.isPending}
                  onClick={() => adjustBalance.mutate()}
                >
                  Apply Balance / Profit Adjustment
                </Button>
              </CardContent>
            </Card>

            <section className="space-y-3 border-y py-4">
              <h2 className="font-semibold">Stock permissions &amp; identity</h2>
              {(["create", "edit"] as const).map((type) => <div key={type} className="flex items-center justify-between gap-3"><Label htmlFor={`permission-${type}`}>Can {type} stock (one use)</Label><Switch id={`permission-${type}`} checked={Number(type === "create" ? activeUser.stock_create_credits : activeUser.stock_edit_credits) >= 1} disabled={permission.isPending} onCheckedChange={(enabled) => permission.mutate({ userId: activeUser.id, type, enabled })} /></div>)}
              <p className="break-all text-sm text-muted-foreground">NID: {activeUser.nid || "Not submitted"}</p>
              <div className="flex items-center justify-between gap-3"><Label htmlFor="nid-verified">NID verified</Label><Switch id="nid-verified" checked={Boolean(activeUser.nid_verified)} disabled={verify.isPending || !activeUser.nid} onCheckedChange={(verified) => verify.mutate({ userId: activeUser.id, verified })} /></div>
            </section>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Add / Deduct User Shares</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Stock</Label>
                    <Select value={stockId} onValueChange={setStockId}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {stocks
                          .filter((s) => !s.is_closed)
                          .map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.symbol}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sh-delta">Qty (+ / -)</Label>
                    <Input
                      id="sh-delta"
                      type="number"
                      value={shareDelta}
                      onChange={(e) => setShareDelta(e.target.value)}
                      placeholder="e.g. 50 or -20"
                      className="num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sh-avg">Avg Price (Opt)</Label>
                    <Input
                      id="sh-avg"
                      type="number"
                      value={shareAvg}
                      onChange={(e) => setShareAvg(e.target.value)}
                      placeholder="Current LTP"
                      className="num"
                    />
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={adjustShares.isPending}
                  onClick={() => adjustShares.mutate()}
                >
                  Update Share Holding
                </Button>

                {userHoldings.length > 0 && (
                  <div className="border-t pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Current Holdings
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {userHoldings.map((h) => {
                        const st = stocks.find((s) => s.id === h.stock_id);
                        return (
                          <Badge key={h.id} variant="secondary" className="num">
                            {st?.symbol ?? "?"}: {h.quantity} sh @ {formatBDT(h.avg_price)}
                          </Badge>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Set New Password</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  For an investor who forgot their password. They will be signed out everywhere.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    aria-label="New password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                  />
                  <Button
                    variant="outline"
                    disabled={resetPassword.isPending}
                    onClick={() => resetPassword.mutate()}
                  >
                    Set password
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              Select an investor to manage.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
