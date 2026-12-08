import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Stock } from "@/lib/app-types";
import { adminEditMongoStock } from "@/lib/admin.functions";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function AdminStockEditor({
  stock,
  onClose,
  onSaved,
}: {
  stock: Stock;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [symbol, setSymbol] = useState(stock.symbol);
  const [name, setName] = useState(stock.name);
  const [sector, setSector] = useState(stock.sector);
  const [category, setCategory] = useState(stock.category);
  const [totalShares, setTotalShares] = useState(String(stock.total_shares ?? 0));
  const [faceValue, setFaceValue] = useState(String(stock.face_value ?? 0));
  const [description, setDescription] = useState(stock.description ?? "");
  const editStock = useServerFn(adminEditMongoStock);
  const save = useMutation({
    mutationFn: async () => {
      if (category !== "A" && category !== "B" && category !== "N" && category !== "Z")
        throw new Error("Choose a category");
      return editStock({
        data: {
          stockId: stock.id,
          symbol,
          name,
          sector,
          category,
          totalShares: Number(totalShares),
          faceValue: Number(faceValue),
          description,
        },
      });
    },
    onSuccess: () => {
      toast.success("Market updated");
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit {stock.symbol}</DialogTitle>
          <DialogDescription>{stock.name}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-symbol">Symbol</Label>
              <Input
                id="edit-symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                required
                maxLength={20}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Company name</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-sector">Sector</Label>
              <Input
                id="edit-sector"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="edit-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["A", "B", "N", "Z"].map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-shares">Total shares</Label>
              <Input
                id="edit-shares"
                type="number"
                min="0"
                step="1"
                value={totalShares}
                onChange={(e) => setTotalShares(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-face">Face value (BDT)</Label>
              <Input
                id="edit-face"
                type="number"
                min="0"
                step="0.01"
                value={faceValue}
                onChange={(e) => setFaceValue(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-description">Description</Label>
            <Input
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={5000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save market"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
