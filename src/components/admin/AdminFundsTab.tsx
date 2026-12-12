import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FundRequest, Profile, Transaction } from "@/lib/app-types";
import { formatBDT, formatSignedBDT } from "@/lib/format";
import { adminReviewMongoFund } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AdminFundsTabProps {
  fundRequests: FundRequest[];
  transactions: Transaction[];
  profiles: Profile[];
}

export function AdminFundsTab({ fundRequests, transactions, profiles }: AdminFundsTabProps) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const userMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const reviewFund = useMutation({
    mutationFn: async ({ id, approve }: { id: string; approve: boolean }) => {
      await adminReviewMongoFund({
        data: {
          id,
          approve,
          note: notes[id]?.trim() || (approve ? "Approved by admin" : "Rejected by admin"),
        },
      });
    },
    onSuccess: () => {
      toast.success("Fund request processed");
      void queryClient.invalidateQueries({ queryKey: ["admin-data"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-report"] });
      void queryClient.invalidateQueries({ queryKey: ["portfolio-data"] });
      void queryClient.invalidateQueries({ queryKey: ["trade-data"] });
      void queryClient.invalidateQueries({ queryKey: ["company-data"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Deposit, Withdrawal &amp; Owner Payout Requests</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {fundRequests.map((r) => {
            const u = userMap.get(r.user_id);
            return (
              <div
                key={r.id}
                className="flex flex-col gap-3 rounded-md border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={r.type === "deposit" ? "default" : "secondary"}
                      className="capitalize"
                    >
                      {r.type}
                    </Badge>
                    <span className="num font-semibold">{formatBDT(r.amount)}</span>
                    <span className="text-xs text-muted-foreground">via {r.method}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {u?.full_name || u?.email || r.user_id} · Ref: <strong>{r.reference}</strong>
                  </p>
                </div>
                {r.status === "pending" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="h-8 w-44"
                      placeholder="Admin note..."
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                    <Button
                      size="sm"
                      disabled={reviewFund.isPending}
                      onClick={() => reviewFund.mutate({ id: r.id, approve: true })}
                    >
                      {r.type === "payout" ? "Mark Paid" : "Approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={reviewFund.isPending}
                      onClick={() => reviewFund.mutate({ id: r.id, approve: false })}
                    >
                      Reject
                    </Button>
                  </div>
                ) : (
                  <Badge variant={r.status === "approved" ? "default" : "destructive"}>
                    {r.status}
                  </Badge>
                )}
              </div>
            );
          })}
          {fundRequests.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No fund requests recorded.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Platform Transaction Ledger (Latest 50)</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto px-0">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-y bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Investor</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Note</th>
                <th className="px-4 py-2 text-right">Amount</th>
                <th className="px-4 py-2 text-right">Bal After</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {transactions.map((t) => {
                const u = userMap.get(t.user_id);
                const amt = Number(t.amount);
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-2 text-muted-foreground">
                      {new Date(t.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2">{u?.email ?? t.user_id.slice(0, 8)}</td>
                    <td className="px-4 py-2 capitalize">{t.type.replace("_", " ")}</td>
                    <td className="px-4 py-2">{t.note}</td>
                    <td
                      className={cn(
                        "num px-4 py-2 text-right font-medium",
                        amt >= 0 ? "text-gain" : "text-loss",
                      )}
                    >
                      {formatSignedBDT(amt)}
                    </td>
                    <td className="num px-4 py-2 text-right">{formatBDT(t.balance_after)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
