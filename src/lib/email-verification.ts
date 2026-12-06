export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/** Accounts created before email verification have no field and stay usable. */
export function isMongoEmailVerified(value: unknown): boolean {
  return value !== null;
}

export function buildEmailVerificationUrl(origin: string, email: string, token: string): string {
  const url = new URL("/verify-email", origin);
  url.searchParams.set("email", email);
  url.searchParams.set("token", token);
  return url.toString();
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character,
  );
}

export function verificationEmailHtml(verificationUrl: string): string {
  const safeUrl = escapeHtml(verificationUrl);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f6f5;font-family:Arial,sans-serif;color:#17231f">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px">
      <div style="background:#ffffff;border:1px solid #dfe7e3;border-radius:12px;padding:32px">
        <p style="margin:0 0 24px;color:#0b6b4f;font-size:20px;font-weight:700">Rangpur Stock</p>
        <h1 style="margin:0 0 16px;font-size:24px">Verify your email</h1>
        <p style="line-height:1.6">Your investor account has been created. Confirm this email address to activate sign-in.</p>
        <p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;background:#0b6b4f;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:700">Verify email address</a></p>
        <p style="font-size:13px;line-height:1.6;color:#52635c">This link works once and expires in 24 hours. If you did not create an account, you can ignore this email.</p>
        <p style="font-size:12px;word-break:break-all;color:#52635c">${safeUrl}</p>
      </div>
    </div>
  </body>
</html>`;
}
