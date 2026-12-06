import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, MailWarning, TrendingUp } from "lucide-react";
import { verifyMongoEmail } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/verify-email")({
  validateSearch: (search: Record<string, unknown>) => ({
    email: typeof search["email"] === "string" ? search["email"] : "",
    token: typeof search["token"] === "string" ? search["token"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Verify Email — Rangpur Stock" },
      { name: "description", content: "Verify your email and activate your Rangpur Stock investor account." },
      { property: "og:title", content: "Verify Email — Rangpur Stock" },
      { property: "og:description", content: "Verify your email and activate your Rangpur Stock investor account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { email, token } = Route.useSearch();
  const started = useRef(false);
  const [state, setState] = useState<"loading" | "success" | "already" | "error">("loading");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!email || !token) {
      setState("error");
      return;
    }
    void verifyMongoEmail({ data: { email, token } })
      .then((result) => setState(result.alreadyVerified ? "already" : "success"))
      .catch(() => setState("error"));
  }, [email, token]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2 font-bold tracking-tight">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <TrendingUp className="h-5 w-5" />
        </span>
        <span className="text-xl">Rangpur Stock</span>
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          {state === "error" ? <MailWarning className="mb-2 h-9 w-9 text-destructive" /> : <CheckCircle2 className="mb-2 h-9 w-9 text-primary" />}
          <CardTitle>
            {state === "loading" ? "Verifying your email…" : state === "error" ? "Verification link is invalid" : "Email verified"}
          </CardTitle>
          <CardDescription>
            {state === "loading" && "Please wait while we activate your account."}
            {state === "success" && "Your account is active and you are now signed in."}
            {state === "already" && "This email was already verified. Sign in with your password."}
            {state === "error" && "The link may have expired or already been used. Request a new link from the sign-in page."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {state === "success" ? (
            <Button asChild className="w-full"><Link to="/trade">Continue to trading</Link></Button>
          ) : state === "already" ? (
            <Button asChild className="w-full"><Link to="/auth">Sign in</Link></Button>
          ) : state === "error" ? (
            <Button asChild className="w-full" variant="outline"><Link to="/auth">Go to sign in</Link></Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
