import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { publicMarketQueryOptions } from "@/lib/market-queries";
import { formatBDT } from "@/lib/format";
import { Button } from "@/components/ui/button";

const description = "How to open an account, deposit, buy and sell shares, and withdraw on Rangpur Stock.";

export const Route = createFileRoute("/help")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicMarketQueryOptions),
  head: () => ({
    meta: [
      { title: "How It Works — Rangpur Stock" },
      { name: "description", content: description },
      { property: "og:title", content: "How It Works — Rangpur Stock" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => (
    <AppShell>
      <p className="py-10 text-center text-muted-foreground">This page could not be loaded. Please try again.</p>
    </AppShell>
  ),
  notFoundComponent: () => (
    <AppShell>
      <p className="py-10 text-center text-muted-foreground">Page not found.</p>
    </AppShell>
  ),
  component: HelpPage,
});

function HelpPage() {
  const { data } = useSuspenseQuery(publicMarketQueryOptions);
  const { settings } = data;
  const feePct = (Number(settings.commission_rate) * 100).toFixed(2);

  const steps = [
    {
      title: "Open your account",
      body: "Sign up with your name and email, then open the verification link we email you. After that you can sign in.",
    },
    {
      title: "Add money",
      body: `Send a deposit request from Portfolio. The minimum deposit is ${formatBDT(settings.min_deposit)}. Your balance is updated once the admin approves it.`,
      extra: settings.deposit_instructions,
    },
    {
      title: "Buy and sell shares",
      body: `Pick a share on the Trade page and place a buy or sell order while the market is open. A ${feePct}% platform fee applies to every buy and every sell.`,
    },
    {
      title: "Follow your portfolio",
      body: "Portfolio shows your shares, profit and loss, order history and every balance change.",
    },
    {
      title: "Withdraw",
      body: "Send a withdrawal request from Portfolio. It is paid out after the admin approves it.",
    },
  ];

  const faqs = [
    {
      q: "What does “Halted” mean on a share?",
      a: "Trading in that share is paused. You can still see it and any shares you hold, but you cannot buy or sell it until it reopens.",
    },
    {
      q: "What happens when a share is closed?",
      a: "Everyone's shares are sold automatically at the current price and the money is added to their balance, less the normal platform fee.",
    },
    {
      q: "I forgot my password. What do I do?",
      a: "Contact the Rangpur Stock admin, who can set a new password for you. You can change it yourself afterwards from Portfolio → BO Profile.",
    },
    {
      q: "Why can't I trade right now?",
      a: "Orders are only accepted while the market is open. The bar at the top of every page shows whether it is open or closed.",
    },
  ];

  return (
    <AppShell marketOpen={settings.market_open}>
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">How Rangpur Stock works</h1>
        <p className="mt-1 text-sm text-muted-foreground">From opening an account to withdrawing your money.</p>

        <ol className="mt-6 space-y-3">
          {steps.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-lg border bg-card p-4">
              <span className="num flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
                {index + 1}
              </span>
              <div>
                <h2 className="font-semibold">{step.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
                {step.extra && (
                  <p className="mt-2 whitespace-pre-line rounded-md bg-muted/60 px-3 py-2 text-sm">{step.extra}</p>
                )}
              </div>
            </li>
          ))}
        </ol>

        <h2 className="mt-10 text-lg font-semibold">Common questions</h2>
        <dl className="mt-3 divide-y rounded-lg border bg-card">
          {faqs.map((faq) => (
            <div key={faq.q} className="p-4">
              <dt className="font-medium">{faq.q}</dt>
              <dd className="mt-1 text-sm text-muted-foreground">{faq.a}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/trade">Start trading</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">See the market</Link>
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
