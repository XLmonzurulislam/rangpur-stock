import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/settings")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Platform Settings — Rangpur Stock Admin" },
      {
        name: "description",
        content: "Set trading platform fees, market controls and transaction limits.",
      },
      { property: "og:title", content: "Platform Settings — Rangpur Stock Admin" },
      {
        property: "og:description",
        content: "Set trading platform fees, market controls and transaction limits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AdminWorkspace view="settings" />,
});
