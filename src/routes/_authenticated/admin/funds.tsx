import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/funds")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Funds & Ledger — Rangpur Stock Admin" },
      {
        name: "description",
        content: "Review deposits, withdrawals and the platform transaction ledger.",
      },
      { property: "og:title", content: "Funds & Ledger — Rangpur Stock Admin" },
      {
        property: "og:description",
        content: "Review deposits, withdrawals and the platform transaction ledger.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AdminWorkspace view="funds" />,
});
