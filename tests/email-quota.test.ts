import { describe, expect, it } from "vitest";
import {
  evaluateQuotaDecision,
  evaluateRateLimitWindow,
  getUtcDayKey,
} from "@/lib/email/quota";

describe("email quota & rate limit guards", () => {
  it("formats UTC day key as YYYY-MM-DD", () => {
    expect(getUtcDayKey(new Date("2026-12-22T23:59:59Z"))).toBe("2026-12-22");
  });

  it("allows sending below daily limit and blocks at/above cap", () => {
    expect(evaluateQuotaDecision(0, 90)).toEqual({ allowed: true, remaining: 90 });
    expect(evaluateQuotaDecision(89, 90)).toEqual({ allowed: true, remaining: 1 });
    expect(evaluateQuotaDecision(90, 90)).toEqual({ allowed: false, remaining: 0 });
    expect(evaluateQuotaDecision(95, 90)).toEqual({ allowed: false, remaining: 0 });
  });

  it("enforces fixed-window cooldowns and resets after expiry", () => {
    const t0 = new Date("2026-12-22T10:00:00Z");
    const first = evaluateRateLimitWindow(null, 1, 60, t0);
    expect(first.allowed).toBe(true);
    expect(first.nextCount).toBe(1);

    const t20 = new Date("2026-12-22T10:00:20Z");
    const blocked = evaluateRateLimitWindow(
      { windowStart: t0, count: 1 },
      1,
      60,
      t20
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(40);

    const t65 = new Date("2026-12-22T10:01:05Z");
    const reset = evaluateRateLimitWindow(
      { windowStart: t0, count: 1 },
      1,
      60,
      t65
    );
    expect(reset.allowed).toBe(true);
    expect(reset.nextCount).toBe(1);
  });
});
