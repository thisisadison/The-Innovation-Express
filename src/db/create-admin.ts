import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { eq } from "drizzle-orm";
import { getDb, schema } from "./index";
import { hashPassword } from "../lib/auth/crypto";
import { normalizeEmail } from "../lib/domains/classifier";

/**
 * Safely creates or updates a production ADMIN or EDITOR account without
 * relying on SEED_DEMO_USERS=true demo credentials.
 *
 * Usage:
 *   DATABASE_URL="<NEON_DIRECT_URL>" \
 *   ADMIN_EMAIL="you@institution.edu" \
 *   ADMIN_PASSWORD="StrongPassword!2026" \
 *   ADMIN_NAME="Your Name" \
 *   ADMIN_ROLE="ADMIN" \
 *   npm run admin:create
 */
async function main() {
  const rawEmail = process.env.ADMIN_EMAIL || "";
  const password = process.env.ADMIN_PASSWORD || "";
  const fullName = (process.env.ADMIN_NAME || "Editorial Administrator").trim();
  const roleInput = (process.env.ADMIN_ROLE || "ADMIN").toUpperCase();

  const parsedEmail = normalizeEmail(rawEmail);
  if (!parsedEmail.valid) {
    console.error("Error: ADMIN_EMAIL must be a valid email address.");
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Error: ADMIN_PASSWORD must be at least 10 characters.");
    process.exit(1);
  }
  if (roleInput !== "ADMIN" && roleInput !== "EDITOR") {
    console.error("Error: ADMIN_ROLE must be 'ADMIN' or 'EDITOR'.");
    process.exit(1);
  }

  const role = roleInput as "ADMIN" | "EDITOR";
  const db = getDb();
  const passwordHash = await hashPassword(password);

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, parsedEmail.email))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(schema.users)
      .set({
        passwordHash,
        fullName,
        role,
        domainStatus: "APPROVED",
        emailVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, existing[0].id));
    console.log(`Updated ${role} account: ${parsedEmail.email}`);
  } else {
    await db.insert(schema.users).values({
      email: parsedEmail.email,
      passwordHash,
      fullName,
      role,
      institutionName:
        process.env.ADMIN_INSTITUTION || "The Innovation Editorial Office",
      verifiedDomain: parsedEmail.domain,
      domainStatus: "APPROVED",
      emailVerifiedAt: new Date(),
    });
    console.log(`Created ${role} account: ${parsedEmail.email}`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("admin:create failed:", err);
  process.exit(1);
});
