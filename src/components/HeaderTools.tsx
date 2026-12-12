import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Moon, Sun, Languages } from "lucide-react";
import { useAuthSession } from "@/lib/auth";
import { getNotifications, markNotificationsRead } from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePreferences } from "@/components/Preferences";
import { toast } from "sonner";
export function HeaderTools() {
  const { user } = useAuthSession(); const { dark, language, toggleDark, toggleLanguage, t } = usePreferences();
  const client = useQueryClient(); const read = useServerFn(markNotificationsRead);
  const { data, isError } = useQuery({ queryKey: ["notifications", user?.id], queryFn: () => getNotifications(), enabled: Boolean(user), refetchInterval: 30_000 });
  const mutation = useMutation({ mutationFn: () => read(), onSuccess: () => { void client.invalidateQueries({ queryKey: ["notifications"] }); }, onError: (e: Error) => toast.error(e.message) });
  return <div className="flex items-center gap-0.5">
    <Button size="icon" variant="ghost" aria-label={dark ? "Light mode" : "Dark mode"} title={dark ? "Light mode" : "Dark mode"} onClick={toggleDark}>{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button>
    <Button size="icon" variant="ghost" aria-label={language === "en" ? "বাংলা" : "English"} title={language === "en" ? "বাংলা" : "English"} onClick={toggleLanguage}><Languages className="size-4" /></Button>
    {user && <Popover><PopoverTrigger asChild><Button size="icon" variant="ghost" className="relative" aria-label="Notifications" title="Notifications"><Bell className="size-4" />{Boolean(data?.unread) && <span className="absolute right-0 top-0 rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">{Math.min(data?.unread ?? 0, 99)}</span>}</Button></PopoverTrigger><PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{t("Notifications")}</h2><Button variant="ghost" size="sm" disabled={mutation.isPending || !data?.unread} onClick={() => mutation.mutate()}>{t("Mark all read")}</Button></div><div className="max-h-80 overflow-y-auto">{isError ? <p className="py-4 text-sm text-loss">Notifications could not be loaded.</p> : !data?.items.length ? <p className="py-4 text-sm text-muted-foreground">{t("No notifications yet.")}</p> : data.items.map((n) => <article key={n.id} className="border-b py-3"><h3 className={n.read ? "text-sm" : "text-sm font-semibold text-primary"}>{n.title}</h3><p className="mt-1 text-xs text-muted-foreground">{n.body}</p><time className="mt-1 block text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</time></article>)}</div></PopoverContent></Popover>}
  </div>;
}
