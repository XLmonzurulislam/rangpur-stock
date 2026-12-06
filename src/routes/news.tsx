import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { publicMarketQueryOptions, publicNewsQueryOptions } from "@/lib/market-queries";

const description = "Latest announcements and market notices from Rangpur Stock.";

export const Route = createFileRoute("/news")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(publicNewsQueryOptions),
      context.queryClient.ensureQueryData(publicMarketQueryOptions),
    ]),
  head: () => ({
    meta: [
      { title: "News & Announcements — Rangpur Stock" },
      { name: "description", content: description },
      { property: "og:title", content: "News & Announcements — Rangpur Stock" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => (
    <AppShell>
      <p className="py-10 text-center text-muted-foreground">News could not be loaded. Please try again.</p>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell>
      <p className="py-10 text-center text-muted-foreground">Page not found.</p>
    </AppShell>
  ),
  component: NewsPage,
});

function NewsPage() {
  const { data: news } = useSuspenseQuery(publicNewsQueryOptions);
  const { data: market } = useSuspenseQuery(publicMarketQueryOptions);

  return (
    <AppShell marketOpen={market.settings.market_open}>
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">News &amp; Announcements</h1>
        <p className="mt-1 text-sm text-muted-foreground">Notices from the Rangpur Stock team, newest first.</p>

        {news.length === 0 ? (
          <div className="mt-6 rounded-lg border bg-card px-4 py-10 text-center text-muted-foreground">
            There are no announcements yet.
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {news.map((item) => (
              <li key={item.id} className="rounded-lg border bg-card p-4">
                <div className="flex items-start gap-3">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <h2 className="font-semibold">{item.title}</h2>
                    {item.created_at && (
                      <p className="num text-xs text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Dhaka",
                        })}
                      </p>
                    )}
                    {item.body && (
                      <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{item.body}</p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
