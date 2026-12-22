import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const USER_ROLES = ["AUTHOR", "EDITOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const DOMAIN_STATUSES = [
  "APPROVED",
  "PENDING_REVIEW",
  "REJECTED",
] as const;
export type DomainStatus = (typeof DOMAIN_STATUSES)[number];

export const DOMAIN_TIERS = ["ALLOW", "BLOCK"] as const;
export type DomainTier = (typeof DOMAIN_TIERS)[number];

export const DOMAIN_MATCH_TYPES = ["EXACT_OR_SUBDOMAIN", "SUFFIX"] as const;
export type DomainMatchType = (typeof DOMAIN_MATCH_TYPES)[number];

export const DOMAIN_SOURCES = [
  "ACADEMIC_TLD",
  "SWOT_ROR",
  "FREE_MAIL",
  "DISPOSABLE",
  "MANUAL",
] as const;
export type DomainSource = (typeof DOMAIN_SOURCES)[number];

export const OTP_PURPOSES = ["REGISTER", "PASSWORD_RESET"] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const DOMAIN_REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
] as const;
export type DomainRequestStatus = (typeof DOMAIN_REQUEST_STATUSES)[number];

export const SUBMISSION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "SCREENING",
  "IN_TRIAGE",
  "FAST_TRACKED",
  "TRANSFER",
  "STANDARD_TRACK",
  "DECLINED",
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export interface ScreeningResult {
  stage: string;
  passed: boolean;
  score?: number;
  flags: string[];
  notes?: string;
  checkedAt: string;
}

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    role: text("role").$type<UserRole>().notNull().default("AUTHOR"),
    institutionName: text("institution_name"),
    verifiedDomain: text("verified_domain").notNull(),
    domainStatus: text("domain_status").$type<DomainStatus>().notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    orcid: text("orcid"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("users_email_unique_idx").on(table.email),
    index("users_domain_idx").on(table.verifiedDomain),
    index("users_role_idx").on(table.role),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ]
);

export const emailOtps = pgTable(
  "email_otps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    purpose: text("purpose").$type<OtpPurpose>().notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("email_otps_lookup_idx").on(
      table.email,
      table.purpose,
      table.createdAt
    ),
  ]
);

export const institutionDomains = pgTable(
  "institution_domains",
  {
    domain: text("domain").primaryKey(),
    institutionName: text("institution_name").notNull(),
    country: text("country"),
    tier: text("tier").$type<DomainTier>().notNull(),
    matchType: text("match_type")
      .$type<DomainMatchType>()
      .notNull()
      .default("EXACT_OR_SUBDOMAIN"),
    source: text("source").$type<DomainSource>().notNull(),
    addedBy: uuid("added_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("institution_domains_tier_idx").on(table.tier),
    index("institution_domains_match_type_idx").on(table.matchType),
  ]
);

export const domainRequests = pgTable(
  "domain_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    domain: text("domain").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    institutionClaimed: text("institution_claimed").notNull(),
    evidenceUrl: text("evidence_url"),
    status: text("status")
      .$type<DomainRequestStatus>()
      .notNull()
      .default("PENDING"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewNotes: text("review_notes"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("domain_requests_status_idx").on(table.status),
    index("domain_requests_domain_idx").on(table.domain),
  ]
);

export const emailQuotaDaily = pgTable("email_quota_daily", {
  dayUtc: text("day_utc").primaryKey(),
  sentCount: integer("sent_count").notNull().default(0),
  dailyLimit: integer("daily_limit").notNull().default(90),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull().default(1),
});

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    journalSlug: text("journal_slug").notNull(),
    title: text("title").notNull(),
    abstract: text("abstract").notNull(),
    significancePitch: text("significance_pitch").notNull(),
    coAuthors: text("co_authors"),
    orcid: text("orcid"),
    status: text("status")
      .$type<SubmissionStatus>()
      .notNull()
      .default("DRAFT"),
    manuscriptKey: text("manuscript_key"),
    manuscriptFilename: text("manuscript_filename"),
    manuscriptSizeBytes: integer("manuscript_size_bytes"),
    manuscriptMime: text("manuscript_mime"),
    // Stage-2 automated plausibility / ethics / AI-screening seam
    screeningJson: jsonb("screening_json").$type<ScreeningResult | null>(),
    triageNotes: text("triage_notes"),
    triagedBy: uuid("triaged_by").references(() => users.id, {
      onDelete: "set null",
    }),
    triagedAt: timestamp("triaged_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("submissions_author_id_idx").on(table.authorId),
    index("submissions_status_idx").on(table.status),
    index("submissions_journal_slug_idx").on(table.journalSlug),
    index("submissions_submitted_at_idx").on(table.submittedAt),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_action_idx").on(table.action),
  ]
);
