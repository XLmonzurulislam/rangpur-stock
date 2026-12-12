import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/market")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Market Operations — Rangpur Stock Admin" },
      { name: "description", content: "Manage exchange instruments, prices and announcements." },
      { property: "og:title", content: "Market Operations — Rangpur Stock Admin" },
      {
        property: "og:description",
        content: "Manage exchange instruments, prices and announcements.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MarketRoute,
});

function MarketRoute() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return path.replace(/\/$/, "") === "/admin/market" ? <><AdminWorkspace view="market" /><Outlet /></> : <Outlet />;
}
