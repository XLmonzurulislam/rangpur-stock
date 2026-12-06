import { describe, expect, it } from "vitest";
import { buildEmailVerificationUrl, isMongoEmailVerified, verificationEmailHtml } from "@/lib/email-verification";
import { decryptGmailAppPassword, encryptGmailAppPassword } from "@/lib/gmail.server";

describe("email verification rules", () => {
  it("requires verification only for new accounts with a null verification date", () => {
    expect(isMongoEmailVerified(null)).toBe(false);
    expect(isMongoEmailVerified(new Date())).toBe(true);
    expect(isMongoEmailVerified(undefined)).toBe(true);
  });

  it("builds a single account-specific verification link", () => {
    const url = buildEmailVerificationUrl("https://rangpurstock.com", "investor@example.com", "secret token");
    expect(url).toBe("https://rangpurstock.com/verify-email?email=investor%40example.com&token=secret+token");
    expect(verificationEmailHtml(url)).toContain("https://rangpurstock.com/verify-email?email=investor%40example.com&amp;token=secret+token");
  });
});

describe("Gmail app password storage", () => {
  it("encrypts and decrypts with the server-only key", async () => {
    const encrypted = await encryptGmailAppPassword("abcd efgh ijkl mnop", "test-only-encryption-key");
    expect(encrypted).not.toContain("abcd");
    expect(await decryptGmailAppPassword(encrypted, "test-only-encryption-key")).toBe("abcd efgh ijkl mnop");
  });

  it("does not decrypt with a different key", async () => {
    const encrypted = await encryptGmailAppPassword("abcdefghijklmnop", "test-only-encryption-key");
    await expect(decryptGmailAppPassword(encrypted, "wrong-key")).rejects.toThrow("Save the app password again");
  });
});
