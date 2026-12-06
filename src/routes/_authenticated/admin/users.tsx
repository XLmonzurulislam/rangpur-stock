import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/users")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Investor Management — Rangpur Stock Admin" },
      {
        name: "description",
        content: "Manage investor accounts, wallets, roles and share holdings.",
      },
      { property: "og:title", content: "Investor Management — Rangpur Stock Admin" },
      {
        property: "og:description",
        content: "Manage investor accounts, wallets, roles and share holdings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AdminWorkspace view="users" />,
});
