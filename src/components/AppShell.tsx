import { BrandLogo } from "@/components/BrandLogo";
import { HeaderTools } from "@/components/HeaderTools";
import { usePreferences } from "@/components/Preferences";
import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BarChart3, Briefcase, LogOut, Newspaper, ShieldCheck, TrendingUp, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
  marketOpen?: boolean;
}

export function AppShell({ children, marketOpen = true }: AppShellProps) {
  const { t } = usePreferences();
  const { user, isAdmin, signOut } = useAuthSession();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const navItems = [
    { to: "/" as const, label: t("Market"), icon: BarChart3 },
    { to: "/trade" as const, label: t("Trade"), icon: TrendingUp },
    { to: "/portfolio" as const, label: t("Portfolio"), icon: Briefcase },
    { to: "/news" as const, label: t("News"), icon: Newspaper },
    ...(user ? [{ to: "/company" as const, label: t("Company"), icon: Briefcase }] : []),
    ...(isAdmin ? [{ to: "/admin" as const, label: "Admin", icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-background text-foreground pb-16 lg:pb-0">
      <div className="bg-terminal text-terminal-foreground text-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-block h-2 w-2 rounded-full",
                marketOpen ? "bg-gain" : "bg-loss",
              )}
            />
            <span className="font-medium">
              Rangpur Stock Market: {marketOpen ? "Open" : "Closed"}
            </span>
          </div>
          <span className="num hidden opacity-80 sm:inline">rangpurstock.com · BDT (৳)</span>
        </div>
      </div>

      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
              <BrandLogo className="h-9 w-9" />
              <span className="text-base sm:text-lg">Rangpur Stock</span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              {navItems.map((item) => {
                const active =
                  item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <HeaderTools />
            {user ? (
              <>
                <div className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2.5 py-1 text-xs xl:flex">
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                  <span className="max-w-[180px] truncate font-medium">{user.email}</span>
                </div>
                <Button variant="outline" size="sm" aria-label="Sign out" onClick={() => void signOut()}>
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Rangpur Stock · All amounts in BDT (৳)</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/" className="hover:text-foreground">Market</Link>
            <Link to="/news" className="hover:text-foreground">News</Link>
            {user && <Link to="/company" className="hover:text-foreground">My Company</Link>}
            <Link to="/help" className="hover:text-foreground">How it works</Link>
            {!user && <Link to="/auth" className="hover:text-foreground">Open an account</Link>}
          </nav>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card lg:hidden"
      >
        <div className="grid grid-flow-col auto-cols-fr">
          {navItems.map((item) => {
            const active =
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}