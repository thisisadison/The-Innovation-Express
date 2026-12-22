import { describe, expect, it } from "vitest";
import {
  generateOtpCode,
  generateSessionToken,
  hashOtpCode,
  hashPassword,
  hashSessionToken,
  safeEqualHex,
  verifyPassword,
} from "@/lib/auth/crypto";

describe("auth crypto utilities", () => {
  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("AstronomyPass!2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("AstronomyPass!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!2026", hash)).toBe(false);
    expect(await verifyPassword("AstronomyPass!2026", "invalid-format")).toBe(
      false
    );
  });

  it("produces unique salts for identical passwords", async () => {
    const h1 = await hashPassword("SamePassword123!");
    const h2 = await hashPassword("SamePassword123!");
    expect(h1).not.toBe(h2);
  });

  it("generates opaque session tokens and matching SHA-256 hashes", () => {
    const { token, tokenHash } = generateSessionToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(tokenHash).toHaveLength(64);
    expect(hashSessionToken(token)).toBe(tokenHash);
    expect(safeEqualHex(tokenHash, hashSessionToken(token))).toBe(true);
    expect(safeEqualHex(tokenHash, hashSessionToken("tampered"))).toBe(false);
  });

  it("generates 6-digit OTPs bound to email and purpose", () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);

    const hReg = hashOtpCode("user@nao.cas.cn", "REGISTER", code);
    const hReset = hashOtpCode("user@nao.cas.cn", "PASSWORD_RESET", code);
    const hOtherUser = hashOtpCode("other@nao.cas.cn", "REGISTER", code);

    expect(hReg).not.toBe(hReset);
    expect(hReg).not.toBe(hOtherUser);
    expect(hReg).toBe(hashOtpCode("USER@NAO.CAS.CN", "REGISTER", code));
  });
});
