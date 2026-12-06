import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Landmark,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Settings,
  TrendingUp,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import { getCurrentMongoUser } from "@/lib/auth.functions";
import { useAuthSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const user = await getCurrentMongoUser();
    if (!user) throw redirect({ to: "/auth" });
    if (!user.isAdmin) throw redirect({ to: "/" });
  },
  component: AdminLayout,
});
const navigation = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard },
  { to: "/admin/users", label: "Investors", icon: Users },
  { to: "/admin/market", label: "Markets & stocks", icon: Landmark },
  { to: "/admin/funds", label: "Funds & ledger", icon: ArrowLeftRight },
  { to: "/admin/reports", label: "Investment reports", icon: ChartNoAxesCombined },
  { to: "/admin/settings", label: "Settings", icon: Settings },
] as const;
function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, signOut } = useAuthSession();
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <Link
          to="/admin"
          className="flex items-center gap-3 border-b border-sidebar-border px-5 py-6"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">Rangpur Stock</p>
            <p className="text-xs text-muted-foreground">Admin workspace</p>
          </div>
        </Link>
        <p className="hidden px-5 pb-2 pt-7 text-xs font-medium uppercase text-muted-foreground lg:block">
          Management
        </p>
        <nav aria-label="Admin navigation" className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
          {navigation.map((item) => (
            <Button
              asChild
              key={item.to}
              variant="ghost"
              className={cn(
                "justify-start gap-3 whitespace-nowrap px-3",
                (item.to === "/admin"
                  ? pathname === "/admin" || pathname === "/admin/"
                  : pathname.startsWith(item.to)) &&
                  "bg-sidebar-accent text-sidebar-accent-foreground",
              )}
            >
              <Link to={item.to}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="absolute inset-x-0 bottom-5 hidden space-y-4 px-5 lg:block">
          <Button asChild variant="outline" className="w-full">
            <Link to="/">
              View exchange
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">Rangpur Stock · BDT (৳)</p>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 items-center justify-between gap-3 border-b bg-card px-5 lg:px-8">
          <div className="flex items-center gap-2 text-sm">
            <span className="h-2 w-2 rounded-full bg-gain" />
            Administration
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden max-w-56 truncate text-xs text-muted-foreground sm:block">
              {user?.email}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => void signOut()}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-7 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
