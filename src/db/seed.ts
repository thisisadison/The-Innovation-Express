import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { eq } from "drizzle-orm";
import { getDb, schema } from "./index";
import { SEED_DOMAINS } from "../lib/domains/seed-data";
import { hashPassword } from "../lib/auth/crypto";

async function seedDomains() {
  const db = getDb();
  let count = 0;

  for (const entry of SEED_DOMAINS) {
    await db
      .insert(schema.institutionDomains)
      .values({
        domain: entry.domain.toLowerCase(),
        institutionName: entry.institutionName,
        country: entry.country ?? null,
        tier: entry.tier,
        matchType: entry.matchType,
        source: entry.source,
      })
      .onConflictDoNothing({
        target: schema.institutionDomains.domain,
      });
    count++;
  }

  console.log(`Seeded ${count} institution/blocklist domain rules (idempotent).`);
}

async function seedDemoUsers() {
  if (process.env.SEED_DEMO_USERS !== "true") {
    console.log("Skipping demo users (set SEED_DEMO_USERS=true to create them).");
    return;
  }

  const db = getDb();
  const demoUsers = [
    {
      email: (process.env.DEMO_ADMIN_EMAIL || "admin@the-innovation.org").toLowerCase(),
      password: process.env.DEMO_ADMIN_PASSWORD || "ChangeMeAdmin!2026",
      fullName: "Editorial Admin",
      role: "ADMIN" as const,
      institutionName: "The Innovation Editorial Office",
      verifiedDomain: "the-innovation.org",
      domainStatus: "APPROVED" as const,
    },
    {
      email: (process.env.DEMO_EDITOR_EMAIL || "editor@the-innovation.org").toLowerCase(),
      password: process.env.DEMO_EDITOR_PASSWORD || "ChangeMeEditor!2026",
      fullName: "Dr. Lin Chen (Astronomy Editor)",
      role: "EDITOR" as const,
      institutionName: "The Innovation Astronomy Editorial Office",
      verifiedDomain: "the-innovation.org",
      domainStatus: "APPROVED" as const,
    },
    {
      email: (process.env.DEMO_AUTHOR_EMAIL || "author@nao.cas.cn").toLowerCase(),
      password: process.env.DEMO_AUTHOR_PASSWORD || "ChangeMeAuthor!2026",
      fullName: "Dr. Wei Zhang",
      role: "AUTHOR" as const,
      institutionName: "National Astronomical Observatories, CAS",
      verifiedDomain: "nao.cas.cn",
      domainStatus: "APPROVED" as const,
    },
  ];

  for (const user of demoUsers) {
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, user.email))
      .limit(1);

    if (existing.length > 0) {
      console.log(`Demo user already exists: ${user.email}`);
      continue;
    }

    const passwordHash = await hashPassword(user.password);
    await db.insert(schema.users).values({
      email: user.email,
      passwordHash,
      fullName: user.fullName,
      role: user.role,
      institutionName: user.institutionName,
      verifiedDomain: user.verifiedDomain,
      domainStatus: user.domainStatus,
      emailVerifiedAt: new Date(),
    });
    console.log(`Created demo ${user.role}: ${user.email}`);
  }
}

async function main() {
  try {
    await seedDomains();
    await seedDemoUsers();
    console.log("Seed complete.");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
}

main();
