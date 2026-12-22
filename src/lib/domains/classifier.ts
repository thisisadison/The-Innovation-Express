import type { DomainRule } from "./seed-data";

export type ClassificationTier = "ALLOW" | "PENDING_REVIEW" | "BLOCK";

export interface DomainClassification {
  tier: ClassificationTier;
  domain: string;
  matchedRule: string | null;
  institutionName: string | null;
  country: string | null;
  reason: string;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeEmail(raw: string): {
  valid: boolean;
  email: string;
  localPart: string;
  domain: string;
  error?: string;
} {
  if (typeof raw !== "string") {
    return { valid: false, email: "", localPart: "", domain: "", error: "Email is required." };
  }

  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254 || CONTROL_CHAR_RE.test(email)) {
    return { valid: false, email: "", localPart: "", domain: "", error: "Invalid email format." };
  }

  if (!SIMPLE_EMAIL_RE.test(email)) {
    return { valid: false, email: "", localPart: "", domain: "", error: "Please enter a valid email address." };
  }

  const parts = email.split("@");
  if (parts.length !== 2) {
    return { valid: false, email: "", localPart: "", domain: "", error: "Invalid email address." };
  }

  const [localPart, domain] = parts;
  if (!localPart || localPart.length > 64 || !domain || domain.length > 253) {
    return { valid: false, email: "", localPart: "", domain: "", error: "Invalid email length." };
  }

  const labels = domain.split(".");
  if (labels.length < 2 || labels.some((label) => !DOMAIN_LABEL_RE.test(label))) {
    return { valid: false, email: "", localPart: "", domain: "", error: "Invalid email domain." };
  }

  return { valid: true, email, localPart, domain };
}

/**
 * Returns candidate domain chain from most-specific to least-specific.
 * Example: `astro.ox.ac.uk` -> `["astro.ox.ac.uk", "ox.ac.uk", "ac.uk", "uk"]`
 */
export function getDomainCandidates(domain: string): string[] {
  const clean = domain.trim().toLowerCase().replace(/\.$/, "");
  const labels = clean.split(".").filter(Boolean);
  const candidates: string[] = [];
  for (let i = 0; i < labels.length; i++) {
    candidates.push(labels.slice(i).join("."));
  }
  return candidates;
}

/**
 * Pure 3-tier domain classification function.
 *
 * Precedence:
 * 1. Explicit BLOCK rule on exact domain or parent domain (free/disposable email)
 * 2. Explicit ALLOW rule (`EXACT_OR_SUBDOMAIN`) on exact domain or parent domain
 * 3. Academic SUFFIX ALLOW rule (e.g., `.edu`, `.edu.cn`, `.ac.uk`, `.ac.cn`)
 * 4. Otherwise `PENDING_REVIEW` (Amber — legitimate private lab / smaller institute can request approval)
 */
export function classifyDomain(
  rawDomain: string,
  rules: DomainRule[]
): DomainClassification {
  const domain = rawDomain.trim().toLowerCase().replace(/\.$/, "");
  const candidates = getDomainCandidates(domain);

  const exactMap = new Map<string, DomainRule>();
  const suffixMap = new Map<string, DomainRule>();

  for (const rule of rules) {
    const key = rule.domain.trim().toLowerCase().replace(/\.$/, "");
    if (rule.matchType === "SUFFIX") {
      suffixMap.set(key, rule);
    } else {
      exactMap.set(key, rule);
    }
  }

  // 1. Check BLOCK rules first (exact or parent domain)
  for (const candidate of candidates) {
    const rule = exactMap.get(candidate);
    if (rule && rule.tier === "BLOCK") {
      return {
        tier: "BLOCK",
        domain,
        matchedRule: rule.domain,
        institutionName: rule.institutionName,
        country: rule.country ?? null,
        reason:
          rule.source === "DISPOSABLE"
            ? "Disposable email addresses are not eligible for Fast-Track submission."
            : "Personal/free webmail domains are not eligible for Fast-Track. Please use an institutional email or submit through our standard track.",
      };
    }
  }

  // 2. Check explicit ALLOW rules (most-specific exact or parent domain wins)
  for (const candidate of candidates) {
    const rule = exactMap.get(candidate);
    if (rule && rule.tier === "ALLOW") {
      return {
        tier: "ALLOW",
        domain,
        matchedRule: rule.domain,
        institutionName: rule.institutionName,
        country: rule.country ?? null,
        reason: `Verified institutional domain (${rule.institutionName}). Eligible for instant Fast-Track access.`,
      };
    }
  }

  // 3. Check academic SUFFIX rules (never match the full domain identically without a subdomain prefix)
  for (const candidate of candidates) {
    if (candidate === domain) continue;
    const rule = suffixMap.get(candidate);
    if (rule && rule.tier === "ALLOW") {
      return {
        tier: "ALLOW",
        domain,
        matchedRule: `*.${rule.domain}`,
        institutionName: rule.institutionName,
        country: rule.country ?? null,
        reason: `Recognized academic domain suffix (*.${rule.domain}). Eligible for instant Fast-Track access.`,
      };
    }
  }

  // 4. Unknown non-free domain -> Amber review queue
  return {
    tier: "PENDING_REVIEW",
    domain,
    matchedRule: null,
    institutionName: null,
    country: null,
    reason:
      "This domain is not yet in our pre-approved academic directory. You can still verify your email and request 1-click editorial domain approval.",
  };
}

/**
 * Normalize an email for anti-alias rate limiting checks (strips `+tag` on local part).
 */
export function canonicalizeEmailForRateLimit(email: string): string {
  const parsed = normalizeEmail(email);
  if (!parsed.valid) return email.trim().toLowerCase();
  const baseLocal = parsed.localPart.split("+")[0];
  return `${baseLocal}@${parsed.domain}`;
}
