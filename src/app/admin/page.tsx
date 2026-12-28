"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  Download,
  HardDrive,
  Loader2,
  Mail,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { formatBytes } from "@/lib/storage/validation";
import { useI18n } from "@/components/I18nProvider";
import { PaginationBar } from "@/components/PaginationBar";
import type { PaginationMeta } from "@/lib/pagination";

interface OverviewData {
  runtime: {
    dbDriver: string;
    emailProvider: string;
    storageProvider: string;
  };
  quota: {
    dayUtc: string;
    sentCount: number;
    dailyLimit: number;
    remaining: number;
  };
  stats: {
    totalUsers: number;
    totalDomains: number;
    totalSubmissions: number;
    totalManuscriptFiles: number;
    totalManuscriptBytes: number;
  };
  housekeeping: {
    expiredSessionsCount: number;
    expiredOtpsCount: number;
    staleRateLimitsCount: number;
    purgeableFiles30dCount: number;
    purgeableFiles30dBytes: number;
    oldAuditLogs90dCount: number;
  };
}

interface DomainRow {
  domain: string;
  institutionName: string;
  country: string | null;
  tier: "ALLOW" | "BLOCK";
  matchType: "EXACT_OR_SUBDOMAIN" | "SUFFIX";
  source: string;
}

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  role: "AUTHOR" | "EDITOR" | "ADMIN";
  verifiedDomain: string;
  domainStatus: string;
  createdAt: string;
}

interface AuditLogRow {
  id: string;
  action: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  targetType: string;
  targetId: string | null;
  createdAt: string;
}

const EMPTY_PAGE: PaginationMeta = {
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
};

export default function AdminPage() {
  const router = useRouter();
  const { t } = useI18n();

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hkMsg, setHkMsg] = useState<string | null>(null);
  const [hkBusy, setHkBusy] = useState<string | null>(null);

  // Domain rules paginated state
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [domainsPage, setDomainsPage] = useState(1);
  const [domainsPagination, setDomainsPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [domainSearchInput, setDomainSearchInput] = useState("");
  const [domainQuery, setDomainQuery] = useState("");
  const [domainTier, setDomainTier] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [newInst, setNewInst] = useState("");
  const [newTier, setNewTier] = useState<"ALLOW" | "BLOCK">("ALLOW");
  const [newMatchType, setNewMatchType] = useState<
    "EXACT_OR_SUBDOMAIN" | "SUFFIX"
  >("EXACT_OR_SUBDOMAIN");

  // Users paginated state
  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [userSearchInput, setUserSearchInput] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");

  // Audit logs paginated state
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [logsPage, setLogsPage] = useState(1);
  const [logsPagination, setLogsPagination] = useState<PaginationMeta>(EMPTY_PAGE);
  const [logSearchInput, setLogSearchInput] = useState("");
  const [logQuery, setLogQuery] = useState("");

  // Debounce search inputs
  useEffect(() => {
    const id = setTimeout(() => {
      setDomainsPage(1);
      setDomainQuery(domainSearchInput.trim());
    }, 250);
    return () => clearTimeout(id);
  }, [domainSearchInput]);

  useEffect(() => {
    const id = setTimeout(() => {
      setUsersPage(1);
      setUserQuery(userSearchInput.trim());
    }, 250);
    return () => clearTimeout(id);
  }, [userSearchInput]);

  useEffect(() => {
    const id = setTimeout(() => {
      setLogsPage(1);
      setLogQuery(logSearchInput.trim());
    }, 250);
    return () => clearTimeout(id);
  }, [logSearchInput]);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Forbidden");
      setOverview(json as OverviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load admin view.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadDomains = useCallback(async () => {
    const sp = new URLSearchParams({
      page: String(domainsPage),
      pageSize: "25",
    });
    if (domainQuery) sp.set("q", domainQuery);
    if (domainTier) sp.set("tier", domainTier);
    const res = await fetch(`/api/admin/domains?${sp.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setDomains(json.domains || []);
      setDomainsPagination(json.pagination || EMPTY_PAGE);
    }
  }, [domainQuery, domainTier, domainsPage]);

  const loadUsers = useCallback(async () => {
    const sp = new URLSearchParams({
      page: String(usersPage),
      pageSize: "20",
    });
    if (userQuery) sp.set("q", userQuery);
    if (userRoleFilter) sp.set("role", userRoleFilter);
    const res = await fetch(`/api/admin/users?${sp.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setUsers(json.users || []);
      setUsersPagination(json.pagination || EMPTY_PAGE);
    }
  }, [userQuery, userRoleFilter, usersPage]);

  const loadLogs = useCallback(async () => {
    const sp = new URLSearchParams({
      page: String(logsPage),
      pageSize: "25",
    });
    if (logQuery) sp.set("q", logQuery);
    const res = await fetch(`/api/admin/audit-logs?${sp.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setLogs(json.auditLogs || []);
      setLogsPagination(json.pagination || EMPTY_PAGE);
    }
  }, [logQuery, logsPage]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (overview) loadDomains();
  }, [overview, loadDomains]);

  useEffect(() => {
    if (overview) loadUsers();
  }, [overview, loadUsers]);

  useEffect(() => {
    if (overview) loadLogs();
  }, [overview, loadLogs]);

  async function handleAddDomain(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: newDomain,
        institutionName: newInst,
        tier: newTier,
        matchType: newMatchType,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to save domain.");
      return;
    }
    setNewDomain("");
    setNewInst("");
    await Promise.all([loadOverview(), loadDomains(), loadLogs()]);
  }

  async function handleDeleteDomain(domain: string) {
    const res = await fetch(`/api/admin/domains/${encodeURIComponent(domain)}`, {
      method: "DELETE",
    });
    if (res.ok) await Promise.all([loadOverview(), loadDomains(), loadLogs()]);
  }

  async function handleChangeRole(
    userId: string,
    role: "AUTHOR" | "EDITOR" | "ADMIN"
  ) {
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (res.ok) await Promise.all([loadUsers(), loadLogs()]);
  }

  async function handleHousekeeping(
    action: "PRUNE_EXPIRED_AUTH" | "PURGE_OLD_FILES" | "PRUNE_OLD_AUDIT_LOGS"
  ) {
    if (action === "PURGE_OLD_FILES") {
      if (
        !window.confirm(
          "Purge manuscript files on resolved submissions older than 30 days? Text records and review history will stay intact."
        )
      ) {
        return;
      }
    }
    if (action === "PRUNE_OLD_AUDIT_LOGS") {
      if (
        !window.confirm(
          "Delete audit logs older than 90 days? Consider clicking Export CSV first."
        )
      ) {
        return;
      }
    }

    setHkBusy(action);
    setHkMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/housekeeping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Housekeeping failed.");

      if (action === "PRUNE_EXPIRED_AUTH") {
        setHkMsg(
          `${t("hkDoneAuth")} (${json.deletedSessions} sessions, ${json.deletedOtps} OTPs, ${json.deletedRateLimits} rate limits)`
        );
      } else if (action === "PURGE_OLD_FILES") {
        setHkMsg(
          `${t("hkDoneFiles")} (${json.purgedCount} files, ${formatBytes(json.freedBytes || 0)})`
        );
      } else {
        setHkMsg(`${t("hkDoneLogs")} (${json.deletedLogs} rows)`);
      }
      await Promise.all([loadOverview(), loadLogs()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Housekeeping failed.");
    } finally {
      setHkBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("adminLoading")}
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error || "Admin access required."}
        </div>
      </div>
    );
  }

  const quotaPct = Math.min(
    100,
    Math.round(
      (overview.quota.sentCount / Math.max(1, overview.quota.dailyLimit)) * 100
    )
  );
  const kvLimitBytes = 1024 * 1024 * 1024; // 1 GB
  const storagePct = Math.min(
    100,
    Math.round((overview.stats.totalManuscriptBytes / kvLimitBytes) * 100)
  );
  const expiredAuthTotal =
    overview.housekeeping.expiredSessionsCount +
    overview.housekeeping.expiredOtpsCount +
    overview.housekeeping.staleRateLimitsCount;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-navy-900">
            {t("adminTitle")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t("adminSub")}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-mono text-slate-700">
            DB: {overview.runtime.dbDriver}
          </span>
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-mono text-slate-700">
            Mail: {overview.runtime.emailProvider}
          </span>
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-mono text-slate-700">
            Storage: {overview.runtime.storageProvider}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Email Quota Guard */}
      <section className="card p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold text-navy-900">
              {t("adminQuotaTitle")} ({overview.quota.dayUtc} UTC)
            </h2>
          </div>
          <span className="text-sm font-semibold text-navy-900">
            {overview.quota.sentCount} / {overview.quota.dailyLimit}{" "}
            {t("adminQuotaSent")}
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full transition-all ${
              quotaPct >= 90
                ? "bg-rose-500"
                : quotaPct >= 70
                  ? "bg-amber-500"
                  : "bg-emerald-500"
            }`}
            style={{ width: `${quotaPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {overview.quota.remaining} {t("adminQuotaRemaining")}
        </p>
      </section>

      {/* Storage & Data Housekeeping */}
      <section className="card p-6 space-y-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-navy-900">
            <HardDrive className="h-5 w-5 text-navy-900" />
            {t("hkTitle")}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t("hkSub")}</p>
        </div>

        {hkMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            {hkMsg}
          </div>
        )}

        {/* Storage Usage Meter */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-navy-900">
              {t("hkStorageLabel")}: {overview.stats.totalManuscriptFiles} files
            </span>
            <span className="font-mono text-slate-700">
              {formatBytes(overview.stats.totalManuscriptBytes)}
              {overview.runtime.storageProvider === "cloudflare-kv"
                ? ` ${t("hkStorageOf")}`
                : ""}
            </span>
          </div>
          {overview.runtime.storageProvider === "cloudflare-kv" && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all ${
                  storagePct >= 85
                    ? "bg-rose-500"
                    : storagePct >= 65
                      ? "bg-amber-500"
                      : "bg-blue-600"
                }`}
                style={{ width: `${storagePct}%` }}
              />
            </div>
          )}
        </div>

        {/* 3 Retention Actions */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-navy-900">
                  {t("hkExpiredAuthLabel")}
                </span>
                <span className="font-mono text-sm font-bold text-navy-900">
                  {expiredAuthTotal}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {t("hkExpiredAuthSub")}
              </p>
            </div>
            <button
              type="button"
              disabled={hkBusy !== null || expiredAuthTotal === 0}
              onClick={() => handleHousekeeping("PRUNE_EXPIRED_AUTH")}
              className="btn-secondary text-xs w-full"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t("hkPruneAuthBtn")}
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-navy-900">
                  {t("hkOldFilesLabel")}
                </span>
                <span className="font-mono text-sm font-bold text-navy-900">
                  {overview.housekeeping.purgeableFiles30dCount}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {t("hkOldFilesSub")} (
                {formatBytes(overview.housekeeping.purgeableFiles30dBytes)})
              </p>
            </div>
            <button
              type="button"
              disabled={
                hkBusy !== null ||
                overview.housekeeping.purgeableFiles30dCount === 0
              }
              onClick={() => handleHousekeeping("PURGE_OLD_FILES")}
              className="btn-secondary text-xs w-full border-amber-300 text-amber-800 hover:bg-amber-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("hkPurgeFilesBtn")}
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-navy-900">
                  {t("hkOldLogsLabel")}
                </span>
                <span className="font-mono text-sm font-bold text-navy-900">
                  {overview.housekeeping.oldAuditLogs90dCount}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {t("hkOldLogsSub")}
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/api/admin/audit-logs?format=csv"
                className="btn-secondary flex-1 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {t("hkExportCsvBtn")}
              </a>
              <button
                type="button"
                disabled={
                  hkBusy !== null ||
                  overview.housekeeping.oldAuditLogs90dCount === 0
                }
                onClick={() => handleHousekeeping("PRUNE_OLD_AUDIT_LOGS")}
                className="btn-secondary flex-1 text-xs border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                {t("hkPruneLogsBtn")}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Domain Allow/Blocklist Manager */}
      <section className="card p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-navy-900 flex items-center gap-2">
            <Shield className="h-5 w-5 text-navy-900" />
            {t("adminDomainsTitle")} ({domainsPagination.total})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field py-1.5 pl-9 text-xs"
                placeholder={t("searchPlaceholderDomains")}
                value={domainSearchInput}
                onChange={(e) => setDomainSearchInput(e.target.value)}
              />
            </div>
            <select
              className="input-field py-1.5 text-xs w-auto min-w-[130px]"
              value={domainTier}
              onChange={(e) => {
                setDomainsPage(1);
                setDomainTier(e.target.value);
              }}
            >
              <option value="">{t("filterAllTiers")}</option>
              <option value="ALLOW">{t("adminAllowOpt")}</option>
              <option value="BLOCK">{t("adminBlockOpt")}</option>
            </select>
          </div>
        </div>

        <form
          onSubmit={handleAddDomain}
          className="grid gap-3 sm:grid-cols-5 items-end"
        >
          <input
            required
            className="input-field sm:col-span-1"
            placeholder="domain.org"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
          />
          <input
            required
            className="input-field sm:col-span-1"
            placeholder={t("adminThInstitution")}
            value={newInst}
            onChange={(e) => setNewInst(e.target.value)}
          />
          <select
            className="input-field"
            value={newTier}
            onChange={(e) => setNewTier(e.target.value as "ALLOW" | "BLOCK")}
          >
            <option value="ALLOW">{t("adminAllowOpt")}</option>
            <option value="BLOCK">{t("adminBlockOpt")}</option>
          </select>
          <select
            className="input-field"
            value={newMatchType}
            onChange={(e) =>
              setNewMatchType(
                e.target.value as "EXACT_OR_SUBDOMAIN" | "SUFFIX"
              )
            }
          >
            <option value="EXACT_OR_SUBDOMAIN">{t("adminExactOpt")}</option>
            <option value="SUFFIX">{t("adminSuffixOpt")}</option>
          </select>
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" />
            {t("adminSaveRule")}
          </button>
        </form>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 font-semibold">{t("adminThDomain")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThInstitution")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThTier")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThSource")}</th>
                <th className="px-4 py-2 font-semibold text-right">
                  {t("adminThAction")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {domains.map((d) => (
                <tr key={d.domain}>
                  <td className="px-4 py-2 font-mono font-medium text-navy-900">
                    {d.matchType === "SUFFIX" ? `*.${d.domain}` : d.domain}
                  </td>
                  <td className="px-4 py-2 text-slate-700">{d.institutionName}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        d.tier === "ALLOW"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {d.tier}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-500">{d.source}</td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => handleDeleteDomain(d.domain)}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          pagination={domainsPagination}
          onPageChange={setDomainsPage}
        />
      </section>

      {/* Users RBAC */}
      <section className="card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-navy-900 flex items-center gap-2">
            <Database className="h-4 w-4 text-navy-900" />
            {t("adminUsersTitle")} ({usersPagination.total})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field py-1.5 pl-9 text-xs"
                placeholder={t("searchPlaceholderUsers")}
                value={userSearchInput}
                onChange={(e) => setUserSearchInput(e.target.value)}
              />
            </div>
            <select
              className="input-field py-1.5 text-xs w-auto min-w-[130px]"
              value={userRoleFilter}
              onChange={(e) => {
                setUsersPage(1);
                setUserRoleFilter(e.target.value);
              }}
            >
              <option value="">{t("filterAllRoles")}</option>
              <option value="AUTHOR">AUTHOR</option>
              <option value="EDITOR">EDITOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 font-semibold">{t("adminThUser")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThDomainStatus")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThRole")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThJoined")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2">
                    <div className="font-medium text-navy-900">{u.fullName}</div>
                    <div className="text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-2">
                    <span className="font-mono">{u.verifiedDomain}</span>{" "}
                    <span className="text-slate-400">({u.domainStatus})</span>
                  </td>
                  <td className="px-4 py-2">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        handleChangeRole(
                          u.id,
                          e.target.value as "AUTHOR" | "EDITOR" | "ADMIN"
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="AUTHOR">AUTHOR</option>
                      <option value="EDITOR">EDITOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="px-4 py-2 text-slate-500">
                    {formatDateTime(u.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar pagination={usersPagination} onPageChange={setUsersPage} />
      </section>

      {/* Audit Logs */}
      <section className="card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-navy-900">
            {t("adminAuditTitle")} ({logsPagination.total})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field py-1.5 pl-9 text-xs"
                placeholder={t("searchPlaceholderLogs")}
                value={logSearchInput}
                onChange={(e) => setLogSearchInput(e.target.value)}
              />
            </div>
            <a
              href="/api/admin/audit-logs?format=csv"
              className="btn-secondary py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {t("hkExportCsvBtn")}
            </a>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2 font-semibold">{t("adminThTime")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThActor")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThAction")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThTarget")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-2">
                    {log.actorName || log.actorEmail ? (
                      <div>
                        <div className="font-medium text-navy-900">
                          {log.actorName || log.actorEmail}
                        </div>
                        {log.actorEmail && (
                          <div className="text-[11px] text-slate-500">
                            {log.actorEmail}
                          </div>
                        )}
                      </div>
                    ) : log.actorId ? (
                      <span className="font-mono text-slate-500">
                        {log.actorId}
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {t("adminActorSystem")}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono font-medium text-navy-900">
                    {log.action}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    {log.targetType}
                    {log.targetId ? `: ${log.targetId}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar pagination={logsPagination} onPageChange={setLogsPage} />
      </section>
    </div>
  );
}
