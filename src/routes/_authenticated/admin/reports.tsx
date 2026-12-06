import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/reports")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Investment Reports — Rangpur Stock Admin" },
      {
        name: "description",
        content: "Compare stock and sector investment, turnover and collected trading fees.",
      },
      { property: "og:title", content: "Investment Reports — Rangpur Stock Admin" },
      {
        property: "og:description",
        content: "Compare stock and sector investment, turnover and collected trading fees.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AdminWorkspace view="reports" />,
});
