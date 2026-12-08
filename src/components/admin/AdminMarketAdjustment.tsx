import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { Stock } from "@/lib/app-types";
import { adminAdjustMongoMarket } from "@/lib/admin-stock.functions";
import { calcMarketAdjustment } from "@/lib/stock-admin-rules";
import { formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export function AdminMarketAdjustment({
  stock,
  onClose,
  onSaved,
}: {
  stock: Stock;
  onClose: () => void;
  onSaved: () => void;
}) {
  const currentCapital = stock.capital ?? stock.price;
  const [capital, setCapital] = useState(String(currentCapital));
  const [profit, setProfit] = useState("0");
  const [loss, setLoss] = useState("0");
  const [note, setNote] = useState("");
  let preview: { price: number; capital: number } | null = null;
  let error = "";
  try {
    preview = calcMarketAdjustment(
      stock.price,
      currentCapital,
      Number(capital),
      Number(profit),
      Number(loss),
    );
  } catch (reason) {
    error = reason instanceof Error ? reason.message : "Invalid amounts";
  }
  const adjustMarket = useServerFn(adminAdjustMongoMarket);
  const save = useMutation({
    mutationFn: () =>
      adjustMarket({
        data: {
          stockId: stock.id,
          capital: Number(capital),
          profit: Number(profit),
          loss: Number(loss),
          expectedPrice: stock.price,
          expectedUpdatedAt: stock.updated_at,
          note,
        },
      }),
    onSuccess: () => {
      toast.success("Capital and market price updated");
      onSaved();
      onClose();
    },
    onError: (reason: Error) => toast.error(reason.message),
  });
  const unchanged =
    Number(capital) === currentCapital && Number(profit) === 0 && Number(loss) === 0;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{stock.symbol} · Capital &amp; profit/loss</DialogTitle>
          <DialogDescription>{stock.name}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-3 border-b pb-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Current price</dt>
            <dd className="num font-semibold">{formatBDT(stock.price)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Current capital</dt>
            <dd className="num font-semibold">{formatBDT(currentCapital)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Recorded profit</dt>
            <dd className="num">{formatBDT(stock.capital_profit ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Recorded loss</dt>
            <dd className="num">{formatBDT(stock.capital_loss ?? 0)}</dd>
          </div>
        </dl>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (preview && !unchanged) save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="market-capital">Capital (BDT)</Label>
            <Input
              id="market-capital"
              type="number"
              min="0.01"
              max="10000000"
              step="0.01"
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="market-profit">Add profit (BDT)</Label>
              <Input
                id="market-profit"
                type="number"
                min="0"
                step="0.01"
                value={profit}
                onChange={(e) => setProfit(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="market-loss">Add loss (BDT)</Label>
              <Input
                id="market-loss"
                type="number"
                min="0"
                step="0.01"
                value={loss}
                onChange={(e) => setLoss(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="market-note">Note</Label>
            <Input
              id="market-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
            />
          </div>
          <div className="border-y py-3">
            <p className="text-sm text-muted-foreground">New market price</p>
            {preview ? (
              <p className="num text-xl font-semibold">{formatBDT(preview.price)}</p>
            ) : (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || !preview || unchanged}>
              {save.isPending ? "Saving…" : "Apply adjustment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
