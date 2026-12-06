import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Rangpur Stock" },
      { name: "description", content: "Password recovery is not available yet on Rangpur Stock." },
      { property: "og:title", content: "Reset Password — Rangpur Stock" },
      { property: "og:description", content: "Password recovery is not available yet on Rangpur Stock." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Password recovery is not available yet</CardTitle>
          <CardDescription>
            Rangpur Stock does not send password reset emails right now, so this page cannot set a new password.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            If you forgot your password, contact the Rangpur Stock admin — they can set a new one for you. Once signed in, you can change it from Portfolio → BO Profile.
          </p>
          <Button asChild className="w-full">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
