import { createFileRoute } from "@tanstack/react-router";
import { AdminWorkspace } from "@/components/admin/AdminWorkspace";
import { adminDataOptions, adminReportOptions } from "@/lib/admin-queries";
export const Route = createFileRoute("/_authenticated/admin/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminDataOptions),
      context.queryClient.ensureQueryData(adminReportOptions),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Platform Overview — Rangpur Stock Admin" },
      {
        name: "description",
        content:
          "Monitor investor cash, investment exposure, pending funds and trading fee revenue.",
      },
      { property: "og:title", content: "Platform Overview — Rangpur Stock Admin" },
      {
        property: "og:description",
        content:
          "Monitor investor cash, investment exposure, pending funds and trading fee revenue.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AdminWorkspace view="overview" />,
});
