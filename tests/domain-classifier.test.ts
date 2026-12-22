import { describe, expect, it } from "vitest";
import {
  canonicalizeEmailForRateLimit,
  classifyDomain,
  getDomainCandidates,
  normalizeEmail,
} from "@/lib/domains/classifier";
import { SEED_DOMAINS } from "@/lib/domains/seed-data";

describe("normalizeEmail", () => {
  it("lowercases and trims valid emails", () => {
    const res = normalizeEmail("  Dr.Smith@Astro.Ox.AC.UK  ");
    expect(res.valid).toBe(true);
    expect(res.email).toBe("dr.smith@astro.ox.ac.uk");
    expect(res.domain).toBe("astro.ox.ac.uk");
  });

  it("rejects malformed emails and control characters", () => {
    expect(normalizeEmail("not-an-email").valid).toBe(false);
    expect(normalizeEmail("a@b").valid).toBe(false);
    expect(normalizeEmail("user@domain.com\r\nBcc:x@y.com").valid).toBe(false);
    expect(normalizeEmail("").valid).toBe(false);
  });
});

describe("getDomainCandidates", () => {
  it("returns ordered parent chain", () => {
    expect(getDomainCandidates("astro.ox.ac.uk")).toEqual([
      "astro.ox.ac.uk",
      "ox.ac.uk",
      "ac.uk",
      "uk",
    ]);
  });
});

describe("classifyDomain (3-tier institutional engine)", () => {
  it("approves known observatories and CAS institutes (Green)", () => {
    expect(classifyDomain("nao.cas.cn", SEED_DOMAINS).tier).toBe("ALLOW");
    expect(classifyDomain("pmo.ac.cn", SEED_DOMAINS).tier).toBe("ALLOW");
    expect(classifyDomain("eso.org", SEED_DOMAINS).tier).toBe("ALLOW");
    expect(classifyDomain("nasa.gov", SEED_DOMAINS).tier).toBe("ALLOW");
    expect(classifyDomain("cern.ch", SEED_DOMAINS).tier).toBe("ALLOW");
  });

  it("approves subdomains of verified universities (Green)", () => {
    const ox = classifyDomain("astro.ox.ac.uk", SEED_DOMAINS);
    expect(ox.tier).toBe("ALLOW");
    expect(ox.matchedRule).toBe("ox.ac.uk");
    expect(ox.institutionName).toBe("University of Oxford");

    const mit = classifyDomain("space.mit.edu", SEED_DOMAINS);
    expect(mit.tier).toBe("ALLOW");
    expect(mit.matchedRule).toBe("mit.edu");
  });

  it("approves unlisted institutions under academic TLD suffixes (Green)", () => {
    const res = classifyDomain("physics.unknown-univ.edu.cn", SEED_DOMAINS);
    expect(res.tier).toBe("ALLOW");
    expect(res.matchedRule).toBe("*.edu.cn");

    const uk = classifyDomain("lab.newcollege.ac.uk", SEED_DOMAINS);
    expect(uk.tier).toBe("ALLOW");
    expect(uk.matchedRule).toBe("*.ac.uk");
  });

  it("blocks free webmail and disposable providers (Red)", () => {
    for (const d of [
      "gmail.com",
      "qq.com",
      "163.com",
      "126.com",
      "outlook.com",
      "yahoo.com",
      "icloud.com",
      "mailinator.com",
      "tempmail.com",
      "sub.gmail.com",
    ]) {
      const res = classifyDomain(d, SEED_DOMAINS);
      expect(res.tier, `Expected ${d} to be BLOCK`).toBe("BLOCK");
    }
  });

  it("sends unknown non-free domains to PENDING_REVIEW (Amber)", () => {
    const res = classifyDomain("new-private-astro-lab.org", SEED_DOMAINS);
    expect(res.tier).toBe("PENDING_REVIEW");
    expect(res.matchedRule).toBeNull();
  });

  it("canonicalizes +aliases for rate limiting", () => {
    expect(canonicalizeEmailForRateLimit("Prof+spam@MIT.edu")).toBe(
      "prof@mit.edu"
    );
  });
});
