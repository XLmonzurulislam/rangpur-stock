import { pbkdf2Sync, webcrypto } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start/server", () => ({ getRequest: vi.fn() }));
vi.mock("@/lib/mongodb.server", () => ({ withMongoDb: vi.fn(), withMongoTransaction: vi.fn() }));

import { hashPassword, verifyPassword } from "@/lib/mongo-auth.server";

vi.stubGlobal("crypto", webcrypto);

afterEach(() => vi.restoreAllMocks());

describe("MongoDB password compatibility", () => {
  it("creates and verifies 310000-iteration hashes without exceeding the native 100000 limit", async () => {
    const nativeDerive = crypto.subtle.deriveBits.bind(crypto.subtle);
    vi.spyOn(crypto.subtle, "deriveBits").mockImplementation((...args) => {
      const algorithm = args[0];
      if (typeof algorithm === "object" && "iterations" in algorithm && Number(algorithm.iterations) > 100_000) {
        throw new Error("Pbkdf2 failed: iteration counts above 100000 are not supported");
      }
      return nativeDerive(...args);
    });
    const stored = await hashPassword("test-password-for-worker");
    expect(stored.split("$")[1]).toBe("310000");
    expect(await verifyPassword("test-password-for-worker", stored)).toBe(true);
    expect(await verifyPassword("wrong-password", stored)).toBe(false);
  });

  it("verifies existing 310000-iteration hashes produced before the fix", async () => {
    const salt = Buffer.from("00112233445566778899aabbccddeeff", "hex");
    const digest = pbkdf2Sync("legacy-test-password", salt, 310_000, 32, "sha256");
    const stored = `pbkdf2_sha256$310000$${salt.toString("base64")}$${digest.toString("base64")}`;
    expect(await verifyPassword("legacy-test-password", stored)).toBe(true);
  });

  it("still verifies 100000-iteration hashes through supported native crypto", async () => {
    const salt = Buffer.from("ffeeddccbbaa99887766554433221100", "hex");
    const digest = pbkdf2Sync("native-test-password", salt, 100_000, 32, "sha256");
    const stored = `pbkdf2_sha256$100000$${salt.toString("base64")}$${digest.toString("base64")}`;
    expect(await verifyPassword("native-test-password", stored)).toBe(true);
  });
});