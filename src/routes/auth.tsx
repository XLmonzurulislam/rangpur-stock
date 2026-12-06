import { useEffect, useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { MailCheck, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { getCurrentMongoUser, resendMongoVerification, signInMongoFn, signUpMongo } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In — Rangpur Stock" },
      { name: "description", content: "Sign in or create your Rangpur Stock investor account." },
      { property: "og:title", content: "Sign In — Rangpur Stock" },
      { property: "og:description", content: "Sign in or create your Rangpur Stock investor account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [boAccount, setBoAccount] = useState("");
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [emailSent, setEmailSent] = useState(true);

  useEffect(() => {
    void getCurrentMongoUser().then((user) => {
      if (user) void navigate({ to: "/trade", replace: true });
    });
  }, [navigate]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Email and password are required");
      return;
    }
    setLoading(true);
    try {
      await signInMongoFn({ data: { email: email.trim(), password } });
      toast.success("Signed in to Rangpur Stock");
      await navigate({ to: "/trade", replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sign in failed";
      if (message.toLowerCase().includes("verify your email")) {
        setAwaitingVerification(true);
        setEmailSent(false);
      } else toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      toast.error("Enter full name, valid email, and a password of 6+ characters");
      return;
    }
    setLoading(true);
    try {
      const result = await signUpMongo({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
          boAccount: boAccount.trim(),
        },
      });
      setEmailSent(result.emailSent);
      setAwaitingVerification(true);
      if (result.emailSent) toast.success("Verification email sent");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create account");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!password) {
      toast.error("Enter your account password to resend the email");
      return;
    }
    setLoading(true);
    try {
      const result = await resendMongoVerification({ data: { email: email.trim(), password } });
      setEmailSent(result.emailSent);
      if (result.alreadyVerified) {
        toast.success("This email is already verified. Please sign in.");
        setAwaitingVerification(false);
      } else if (result.emailSent) toast.success("A new verification email has been sent");
      else toast.error("The email could not be sent. Ask the admin to check Gmail settings.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend verification email");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2 font-bold tracking-tight">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <TrendingUp className="h-5 w-5" />
        </span>
        <span className="text-xl">Rangpur Stock</span>
      </Link>

      <Card className="w-full max-w-md">
        {awaitingVerification ? (
          <>
            <CardHeader>
              <MailCheck className="mb-2 h-10 w-10 text-primary" />
              <CardTitle>Verify your email</CardTitle>
              <CardDescription>
                {emailSent
                  ? `We sent a verification link to ${email}. Open it within 24 hours to activate your account.`
                  : `Your account is waiting for email verification. The last email could not be sent; use the button below after Gmail is configured.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Check your inbox and spam folder. You cannot sign in until the email is verified.</p>
              <div className="space-y-1.5">
                <Label htmlFor="resend-pass">Account password</Label>
                <Input id="resend-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="button" className="w-full" disabled={loading} onClick={handleResend}>
                {loading ? "Sending…" : "Resend verification email"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setAwaitingVerification(false)}>
                Back to sign in
              </Button>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle>Investor Access</CardTitle>
              <CardDescription>Sign in or open your Rangpur Stock trading account.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="signin">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Sign In</TabsTrigger>
                  <TabsTrigger value="signup">Create Account</TabsTrigger>
                </TabsList>

                <TabsContent value="signin" className="mt-4">
                  <form onSubmit={handleSignIn} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="si-email">Email</Label>
                      <Input id="si-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="si-pass">Password</Label>
                      <Input id="si-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? "Signing in..." : "Sign In"}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signup" className="mt-4">
                  <form onSubmit={handleSignUp} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="su-name">Full Name</Label>
                      <Input id="su-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Md. Ashraful Islam" />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="su-phone">Phone</Label>
                        <Input id="su-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XXXXXXXX" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-bo">BO Account (Optional)</Label>
                        <Input id="su-bo" value={boAccount} onChange={(e) => setBoAccount(e.target.value)} placeholder="120XXXXXXXXXXXXX" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="su-email">Email</Label>
                      <Input id="su-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="su-pass">Password (min 6 chars)</Label>
                      <Input id="su-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? "Opening account..." : "Open Investor Account"}
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">A verification link will be sent to your email.</p>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
