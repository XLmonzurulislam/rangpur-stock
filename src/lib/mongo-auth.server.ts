import { getRequest } from "@tanstack/react-start/server";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 as sha256Hash } from "@noble/hashes/sha2.js";
import { EMAIL_VERIFICATION_TTL_MS, isMongoEmailVerified } from "@/lib/email-verification";
import { withMongoDb, withMongoTransaction } from "@/lib/mongodb.server";

const SESSION_COOKIE = "bazar_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_ITERATIONS = 310_000;

export type MongoAuthUser = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  isAdmin: boolean;
};

type AccountInput = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  boAccount: string;
};

function bytesToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Buffer.from(digest).toString("hex");
}

async function derivePassword(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  // Worker Web Crypto caps PBKDF2 at 100,000 iterations. Preserve the stronger
  // stored hashes (including existing accounts) with a portable implementation.
  if (iterations > 100_000) {
    return pbkdf2Async(sha256Hash, new TextEncoder().encode(password), Uint8Array.from(salt), {
      c: iterations,
      dkLen: 32,
    });
  }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(salt), iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt, PASSWORD_ITERATIONS);
  return `pbkdf2_sha256$${PASSWORD_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterationText, saltText, expectedText] = stored.split("$");
  if (scheme !== "pbkdf2_sha256" || !iterationText || !saltText || !expectedText) return false;
  const iterations = Number(iterationText);
  if (!Number.isSafeInteger(iterations) || iterations < 100_000) return false;

  const salt = Buffer.from(saltText, "base64");
  const expected = Buffer.from(expectedText, "base64");
  const actual = Buffer.from(await derivePassword(password, salt, iterations));
  if (expected.length !== actual.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= (actual[index] ?? 0) ^ (expected[index] ?? 0);
  }
  return difference === 0;
}

function sessionTokenFromRequest(): string | null {
  const cookie = getRequest().headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === SESSION_COOKIE && value.length > 0) return value.join("=");
  }
  return null;
}

export async function getMongoAuthUser(uri: string, databaseName: string): Promise<MongoAuthUser | null> {
  const token = sessionTokenFromRequest();
  if (!token) return null;
  const tokenHash = await sha256(token);

  return withMongoDb(uri, databaseName, async (db) => {
    // One round trip: every extra query costs a full network hop to the database.
    const [session] = await db
      .collection("sessions")
      .aggregate([
        { $match: { token_hash: tokenHash, expires_at: { $gt: new Date() } } },
        { $limit: 1 },
        { $lookup: { from: "users", localField: "user_id", foreignField: "id", as: "users" } },
        { $lookup: { from: "profiles", localField: "user_id", foreignField: "id", as: "profiles" } },
        {
          $lookup: {
            from: "user_roles",
            let: { userId: "$user_id" },
            pipeline: [
              { $match: { $expr: { $eq: ["$user_id", "$$userId"] }, role: "admin" } },
              { $limit: 1 },
            ],
            as: "admin_roles",
          },
        },
      ])
      .toArray();
    if (!session) return null;
    const userId = String(session["user_id"]);
    const user = (session["users"] as Record<string, unknown>[])[0];
    const profile = (session["profiles"] as Record<string, unknown>[])[0];
    const adminRole = (session["admin_roles"] as unknown[])[0];
    if (!user || !profile || profile["status"] !== "active" || !isMongoEmailVerified(user["email_verified_at"])) return null;
    return {
      id: userId,
      email: String(user["email"]),
      fullName: String(profile["full_name"] ?? ""),
      status: String(profile["status"]),
      isAdmin: Boolean(adminRole),
    };
  });
}

async function newVerificationFields() {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const now = new Date();
  return {
    token,
    fields: {
      email_verified_at: null,
      email_verification_token_hash: await sha256(token),
      email_verification_expires_at: new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS),
      email_verification_sent_at: now,
    },
  };
}

export async function createMongoAccount(
  uri: string,
  databaseName: string,
  input: AccountInput,
  makeAdmin: boolean,
): Promise<{ id: string; verificationToken: string }> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const verification = await newVerificationFields();

  await withMongoTransaction(uri, databaseName, async (db, session) => {
    const existing = await db.collection("users").findOne({ email }, { session });
    if (existing) throw new Error("An account with this email already exists");
    const now = new Date();
    await db.collection("users").insertOne(
      { id: userId, email, password_hash: passwordHash, created_at: now, ...verification.fields },
      { session },
    );
    await db.collection("profiles").insertOne(
      {
        id: userId,
        email,
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        bo_account: input.boAccount.trim(),
        nid: "",
        address: "",
        avatar_url: null,
        status: "active",
        created_at: now,
      },
      { session },
    );
    await db.collection("wallets").insertOne({ user_id: userId, balance: 0, updated_at: now }, { session });
    const roles = makeAdmin ? ["user", "admin"] : ["user"];
    await db.collection("user_roles").insertMany(
      roles.map((role) => ({ id: crypto.randomUUID(), user_id: userId, role })),
      { session },
    );
  });
  return { id: userId, verificationToken: verification.token };
}

export async function signInMongo(uri: string, databaseName: string, emailInput: string, password: string): Promise<string> {
  const email = emailInput.trim().toLowerCase();
  return withMongoDb(uri, databaseName, async (db) => {
    const user = await db.collection("users").findOne({ email });
    if (!user) throw new Error("Invalid email or password");
    const valid = await verifyPassword(password, String(user["password_hash"]));
    if (!valid) throw new Error("Invalid email or password");
    const userId = String(user["id"]);
    const profile = await db.collection("profiles").findOne({ id: userId });
    if (profile?.["status"] !== "active") throw new Error("This account is suspended");
    if (!isMongoEmailVerified(user["email_verified_at"])) throw new Error("Please verify your email before signing in");
    return userId;
  });
}

export async function resendMongoEmailVerification(
  uri: string,
  databaseName: string,
  emailInput: string,
  password: string,
): Promise<{ email: string; token: string } | null> {
  const email = emailInput.trim().toLowerCase();
  return withMongoDb(uri, databaseName, async (db) => {
    const user = await db.collection("users").findOne({ email });
    if (!user || !(await verifyPassword(password, String(user["password_hash"])))) {
      throw new Error("Invalid email or password");
    }
    if (isMongoEmailVerified(user["email_verified_at"])) return null;
    const profile = await db.collection("profiles").findOne({ id: String(user["id"]) });
    if (profile?.["status"] !== "active") throw new Error("This account is suspended");
    const sentAt = user["email_verification_sent_at"];
    if (sentAt instanceof Date && Date.now() - sentAt.getTime() < 60_000) {
      throw new Error("A verification email was just sent. Please wait one minute before trying again.");
    }
    const verification = await newVerificationFields();
    await db.collection("users").updateOne(
      { id: String(user["id"]), email_verified_at: null },
      { $set: verification.fields },
    );
    return { email, token: verification.token };
  });
}

export async function verifyMongoEmailToken(
  uri: string,
  databaseName: string,
  emailInput: string,
  token: string,
): Promise<{ userId: string; alreadyVerified: boolean }> {
  const email = emailInput.trim().toLowerCase();
  const tokenHash = await sha256(token);
  return withMongoDb(uri, databaseName, async (db) => {
    const user = await db.collection("users").findOne({ email });
    if (!user) throw new Error("This verification link is invalid or has expired");
    if (isMongoEmailVerified(user["email_verified_at"])) {
      return { userId: String(user["id"]), alreadyVerified: true };
    }
    const result = await db.collection("users").updateOne(
      {
        id: String(user["id"]),
        email_verified_at: null,
        email_verification_token_hash: tokenHash,
        email_verification_expires_at: { $gt: new Date() },
      },
      {
        $set: { email_verified_at: new Date() },
        $unset: {
          email_verification_token_hash: "",
          email_verification_expires_at: "",
          email_verification_sent_at: "",
        },
      },
    );
    if (result.matchedCount !== 1) throw new Error("This verification link is invalid or has expired");
    return { userId: String(user["id"]), alreadyVerified: false };
  });
}

export async function createMongoSession(uri: string, databaseName: string, userId: string): Promise<string> {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const tokenHash = await sha256(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_SECONDS * 1000);
  await withMongoDb(uri, databaseName, async (db) => {
    await db.collection("sessions").insertOne({
      id: crypto.randomUUID(),
      user_id: userId,
      token_hash: tokenHash,
      created_at: now,
      expires_at: expiresAt,
    });
  });
  return token;
}

export async function deleteMongoSession(uri: string, databaseName: string): Promise<void> {
  const token = sessionTokenFromRequest();
  if (!token) return;
  const tokenHash = await sha256(token);
  await withMongoDb(uri, databaseName, async (db) => {
    await db.collection("sessions").deleteOne({ token_hash: tokenHash });
  });
}

/**
 * Replaces a user's password and signs out their other devices. When
 * `currentPassword` is given it must match (the owner changing their own).
 */
export async function setMongoPassword(
  uri: string,
  databaseName: string,
  userId: string,
  newPassword: string,
  currentPassword?: string,
): Promise<void> {
  const keepToken = currentPassword === undefined ? null : sessionTokenFromRequest();
  const keepHash = keepToken ? await sha256(keepToken) : null;
  const passwordHash = await hashPassword(newPassword);
  await withMongoDb(uri, databaseName, async (db) => {
    const user = await db.collection("users").findOne({ id: userId });
    if (!user) throw new Error("Account not found");
    if (
      currentPassword !== undefined &&
      !(await verifyPassword(currentPassword, String(user["password_hash"])))
    )
      throw new Error("Current password is incorrect");
    await db.collection("users").updateOne({ id: userId }, { $set: { password_hash: passwordHash } });
    await db
      .collection("sessions")
      .deleteMany({ user_id: userId, ...(keepHash ? { token_hash: { $ne: keepHash } } : {}) });
  });
}
