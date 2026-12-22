import { getDb, schema } from "@/db";
import { classifyDomain, type DomainClassification } from "./classifier";
import { SEED_DOMAINS, type DomainRule } from "./seed-data";

/**
 * Fetches domain rules from PostgreSQL and classifies the given domain.
 * Always falls back safely to the built-in seed rules if the table is empty
 * (e.g., before `npm run db:seed` has been executed).
 */
export async function classifyDomainFromDb(
  domain: string
): Promise<DomainClassification> {
  const db = getDb();
  const rows = await db
    .select({
      domain: schema.institutionDomains.domain,
      institutionName: schema.institutionDomains.institutionName,
      country: schema.institutionDomains.country,
      tier: schema.institutionDomains.tier,
      matchType: schema.institutionDomains.matchType,
      source: schema.institutionDomains.source,
    })
    .from(schema.institutionDomains);

  const rules: DomainRule[] = rows.length > 0 ? rows : SEED_DOMAINS;
  return classifyDomain(domain, rules);
}
