import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { adminStockRequests, adminReviewStockRequest } from "@/lib/admin-owner.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBDT } from "@/lib/format";
export function AdminStockRequests({ onSaved }: { onSaved: () => void }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data, refetch, isError } = useQuery({ queryKey: ["admin-stock-requests"], queryFn: () => adminStockRequests() });
  const review = useServerFn(adminReviewStockRequest);
  const mutation = useMutation({ mutationFn: ({ id, approve }: { id: string; approve: boolean }) => review({ data: { id, approve, note: notes[id] ?? "" } }), onSuccess: () => { toast.success("Stock request reviewed"); void refetch(); onSaved(); }, onError: (e: Error) => toast.error(e.message) });
  return <section className="space-y-3 border-y py-5"><h2 className="font-semibold">Owner stock requests</h2>{isError && <p className="text-loss">Requests could not be loaded.</p>}{data?.requests.length === 0 && <p className="text-sm text-muted-foreground">No stock requests yet.</p>}{data?.requests.map((r) => <article key={r.id} className="rounded-md border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{r.symbol} · {r.name}</h3><p className="text-sm text-muted-foreground">{r.type} · {r.sector} · {r.total_shares.toLocaleString()} shares · {formatBDT(r.price)}</p><p className="mt-1 break-all text-xs text-muted-foreground">Owner: {r.user_id}</p><p className="mt-2 text-sm">{r.description}</p></div><span className="text-sm capitalize">{r.status}</span></div>{r.status === "pending" ? <div className="mt-3 flex flex-wrap gap-2"><Input aria-label={`Review note for ${r.symbol}`} placeholder="Review note / rejection reason" className="sm:max-w-sm" value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} /><Button disabled={mutation.isPending} onClick={() => mutation.mutate({ id: r.id, approve: true })}>Approve</Button><Button disabled={mutation.isPending} variant="destructive" onClick={() => mutation.mutate({ id: r.id, approve: false })}>Reject</Button></div> : <p className="mt-2 text-sm text-muted-foreground">{r.admin_note}</p>}</article>)}</section>;
}
