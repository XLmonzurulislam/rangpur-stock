import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, Save, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { Settings } from "@/lib/app-types";
import type { EmailSettings } from "@/lib/gmail.server";
import { adminSaveMongoEmailSettings, adminSaveMongoSettings, adminTestMongoEmailSettings } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function AdminSettings({ settings, emailSettings }: { settings: Settings; emailSettings: EmailSettings }) {
  const client = useQueryClient();
  const [rate, setRate] = useState(String(settings.commission_rate * 100));
  const [minimum, setMinimum] = useState(String(settings.min_deposit));
  const [withdrawal, setWithdrawal] = useState(String(settings.min_withdrawal ?? 0));
  const [maxQty, setMaxQty] = useState(String(settings.max_order_quantity ?? 1_000_000));
  const [instructions, setInstructions] = useState(settings.deposit_instructions);
  const [market, setMarket] = useState(settings.market_open);
  const [buy, setBuy] = useState(settings.buy_enabled ?? true);
  const [sell, setSell] = useState(settings.sell_enabled ?? true);
  const [withdraw, setWithdraw] = useState(settings.withdrawals_enabled ?? true);
  const [gmailAddress, setGmailAddress] = useState(emailSettings.gmail_address);
  const [senderName, setSenderName] = useState(emailSettings.sender_name || "Rangpur Stock");
  const [appPassword, setAppPassword] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      if (!rate.trim() || !minimum.trim() || !withdrawal.trim() || !maxQty.trim())
        throw new Error("Complete all numeric settings");
      await adminSaveMongoSettings({
        data: {
          commissionRate: Number(rate) / 100,
          minDeposit: Number(minimum),
          depositInstructions: instructions.trim(),
          marketOpen: market,
          buyEnabled: buy,
          sellEnabled: sell,
          withdrawalsEnabled: withdraw,
          minWithdrawal: Number(withdrawal),
          maxOrderQuantity: Number(maxQty),
        },
      });
    },
    onSuccess: async () => {
      await Promise.all(
        ["admin-data", "admin-report", "trade-data", "portfolio-data", "public-market"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
      toast.success("Platform settings saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveEmail = useMutation({
    mutationFn: async () => {
      await adminSaveMongoEmailSettings({
        data: { gmailAddress: gmailAddress.trim(), senderName: senderName.trim(), appPassword },
      });
    },
    onSuccess: async () => {
      setAppPassword("");
      await client.invalidateQueries({ queryKey: ["admin-data"] });
      toast.success("Gmail settings saved securely");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const testEmail = useMutation({
    mutationFn: () => adminTestMongoEmailSettings(),
    onSuccess: () => toast.success("Test email sent to the saved Gmail address"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="max-w-4xl space-y-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-8"
      >
        <section className="border-b pb-8">
          <div className="mb-5 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Exchange controls</h2>
          </div>
          <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
            {[
              { label: "Market open", value: market, change: setMarket },
              { label: "Allow buying", value: buy, change: setBuy },
              { label: "Allow selling", value: sell, change: setSell },
              { label: "Allow withdrawals", value: withdraw, change: setWithdraw },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between border-b py-3">
                <Label>{item.label}</Label>
                <Switch aria-label={item.label} checked={item.value} onCheckedChange={item.change} />
              </div>
            ))}
          </div>
        </section>
        <section className="border-b pb-8">
          <h2 className="mb-5 text-lg font-semibold">Fees & transaction limits</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="platform-fee">Trading platform fee (%)</Label>
              <Input id="platform-fee" type="number" min="0" max="20" step="0.01" required value={rate} onChange={(e) => setRate(e.target.value)} />
              <p className="text-xs text-muted-foreground">Buy & sell commission · current rate {(settings.commission_rate * 100).toFixed(2)}%</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="max-order">Maximum shares per order</Label>
              <Input id="max-order" type="number" min="1" max="1000000" step="1" required value={maxQty} onChange={(e) => setMaxQty(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="min-deposit">Minimum deposit (BDT)</Label>
              <Input id="min-deposit" type="number" min="0" step="0.01" required value={minimum} onChange={(e) => setMinimum(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="min-withdrawal">Minimum withdrawal (BDT)</Label>
              <Input id="min-withdrawal" type="number" min="0" step="0.01" required value={withdrawal} onChange={(e) => setWithdrawal(e.target.value)} />
            </div>
          </div>
        </section>
        <section>
          <h2 className="mb-5 text-lg font-semibold">Payment information</h2>
          <Label htmlFor="deposit-note">Deposit instructions</Label>
          <Textarea id="deposit-note" className="mt-2 min-h-28" maxLength={2000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </section>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
          <span className="text-xs text-muted-foreground">Last updated: {settings.updated_at ? new Date(settings.updated_at).toLocaleString() : "Not set"}</span>
          <Button type="submit" disabled={save.isPending}>
            <Save className="h-4 w-4" />
            {save.isPending ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>

      <form
        className="space-y-5 border-t pt-8"
        onSubmit={(e) => {
          e.preventDefault();
          saveEmail.mutate();
        }}
      >
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Gmail for account verification</h2>
          </div>
          <p className="text-sm text-muted-foreground">New investors receive a verification link through this Gmail account. The app password is encrypted and is never shown again.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="gmail-address">Gmail address</Label>
            <Input id="gmail-address" type="email" autoComplete="username" required maxLength={200} value={gmailAddress} onChange={(e) => setGmailAddress(e.target.value)} placeholder="yourname@gmail.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-sender-name">Sender name</Label>
            <Input id="email-sender-name" required maxLength={100} value={senderName} onChange={(e) => setSenderName(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="gmail-app-password">Gmail app password</Label>
          <Input id="gmail-app-password" type="password" autoComplete="new-password" maxLength={200} value={appPassword} onChange={(e) => setAppPassword(e.target.value)} placeholder={emailSettings.has_app_password ? "Saved — leave blank to keep it" : "16-character app password"} />
          <p className="text-xs text-muted-foreground">
            Turn on 2-Step Verification in Google, then create an <a className="underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">app password</a>. Do not use your normal Gmail password. {emailSettings.has_app_password && "Leave this blank to keep the saved password."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <span className="text-xs text-muted-foreground">
            {emailSettings.has_app_password ? "App password saved" : "Gmail is not configured"}
            {emailSettings.updated_at && ` · Updated ${new Date(emailSettings.updated_at).toLocaleString()}`}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={!emailSettings.has_app_password || testEmail.isPending || saveEmail.isPending} onClick={() => testEmail.mutate()}>
              <Send className="h-4 w-4" />
              {testEmail.isPending ? "Sending test…" : "Send test email"}
            </Button>
            <Button type="submit" disabled={saveEmail.isPending || testEmail.isPending}>
              <Save className="h-4 w-4" />
              {saveEmail.isPending ? "Saving…" : "Save Gmail settings"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
