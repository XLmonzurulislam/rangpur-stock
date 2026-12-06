import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  createMongoAccount,
  createMongoSession,
  deleteMongoSession,
  getMongoAuthUser,
  resendMongoEmailVerification,
  signInMongo,
  verifyMongoEmailToken,
} from "@/lib/mongo-auth.server";
import { sendMongoVerificationEmail } from "@/lib/gmail.server";

function setSessionCookie(token: string, maxAge: number) {
  // Behind a reverse proxy (self-hosted) the app sees plain HTTP; the proxy reports the real scheme.
  const request = getRequest();
  const isHttps =
    new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const secure = isHttps ? "; Secure" : "";
  setResponseHeader(
    "Set-Cookie",
    `bazar_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  );
}

function requestOrigin(): string {
  const request = getRequest();
  const url = new URL(request.url);
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || url.host;
  return `${protocol}://${host}`;
}

export const getCurrentMongoUser = createServerFn({ method: "GET" }).handler(async () => {
  const uri = process.env["MONGODB_URI"];
  if (!uri) return null;
  return getMongoAuthUser(uri, process.env["MONGODB_DB_NAME"] ?? "bazar_share");
});

export const signUpMongo = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      fullName: z.string().trim().min(1).max(120),
      email: z.string().trim().email().max(200),
      password: z.string().min(6).max(200),
      phone: z.string().max(40).optional().default(""),
      boAccount: z.string().max(40).optional().default(""),
    }),
  )
  .handler(async ({ data }) => {
    const uri = process.env["MONGODB_URI"];
    if (!uri) throw new Error("MongoDB is not configured");
    const databaseName = process.env["MONGODB_DB_NAME"] ?? "bazar_share";
    const adminEmail = process.env["MONGODB_ADMIN_EMAIL"]?.trim().toLowerCase();
    const email = data.email.toLowerCase();
    const account = await createMongoAccount(
      uri,
      databaseName,
      { ...data, email },
      Boolean(adminEmail && adminEmail === email),
    );
    try {
      await sendMongoVerificationEmail(uri, databaseName, email, account.verificationToken, requestOrigin());
      return { id: account.id, emailSent: true };
    } catch {
      return { id: account.id, emailSent: false };
    }
  });

export const signInMongoFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.string().trim().email(), password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const uri = process.env["MONGODB_URI"];
    if (!uri) throw new Error("MongoDB is not configured");
    const databaseName = process.env["MONGODB_DB_NAME"] ?? "bazar_share";
    const userId = await signInMongo(uri, databaseName, data.email, data.password);
    const token = await createMongoSession(uri, databaseName, userId);
    setSessionCookie(token, 60 * 60 * 24 * 7);
    return { id: userId };
  });

export const resendMongoVerification = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.string().trim().email(), password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const uri = process.env["MONGODB_URI"];
    if (!uri) throw new Error("MongoDB is not configured");
    const databaseName = process.env["MONGODB_DB_NAME"] ?? "bazar_share";
    const verification = await resendMongoEmailVerification(uri, databaseName, data.email, data.password);
    if (!verification) return { alreadyVerified: true, emailSent: false };
    try {
      await sendMongoVerificationEmail(uri, databaseName, verification.email, verification.token, requestOrigin());
      return { alreadyVerified: false, emailSent: true };
    } catch {
      return { alreadyVerified: false, emailSent: false };
    }
  });

export const verifyMongoEmail = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ email: z.string().trim().email(), token: z.string().min(20).max(200) }),
  )
  .handler(async ({ data }) => {
    const uri = process.env["MONGODB_URI"];
    if (!uri) throw new Error("MongoDB is not configured");
    const databaseName = process.env["MONGODB_DB_NAME"] ?? "bazar_share";
    const result = await verifyMongoEmailToken(uri, databaseName, data.email, data.token);
    if (!result.alreadyVerified) {
      const sessionToken = await createMongoSession(uri, databaseName, result.userId);
      setSessionCookie(sessionToken, 60 * 60 * 24 * 7);
    }
    return result;
  });

export const signOutMongo = createServerFn({ method: "POST" }).handler(async () => {
  const uri = process.env["MONGODB_URI"];
  if (uri) await deleteMongoSession(uri, process.env["MONGODB_DB_NAME"] ?? "bazar_share");
  setSessionCookie("", 0);
  return { ok: true };
});
