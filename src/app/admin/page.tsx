"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Plus, Shield, Trash2 } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { useI18n } from "@/components/I18nProvider";

interface AdminOverview {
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
  domains: Array<{
    domain: string;
    institutionName: string;
    country: string | null;
    tier: "ALLOW" | "BLOCK";
    matchType: "EXACT_OR_SUBDOMAIN" | "SUFFIX";
    source: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: "AUTHOR" | "EDITOR" | "ADMIN";
    verifiedDomain: string;
    domainStatus: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
  }>;
}

export default function AdminPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newDomain, setNewDomain] = useState("");
  const [newInst, setNewInst] = useState("");
  const [newTier, setNewTier] = useState<"ALLOW" | "BLOCK">("ALLOW");
  const [newMatchType, setNewMatchType] = useState<
    "EXACT_OR_SUBDOMAIN" | "SUFFIX"
  >("EXACT_OR_SUBDOMAIN");

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Forbidden");
      setData(json as AdminOverview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load admin view.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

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
    await loadOverview();
  }

  async function handleDeleteDomain(domain: string) {
    const res = await fetch(`/api/admin/domains/${encodeURIComponent(domain)}`, {
      method: "DELETE",
    });
    if (res.ok) await loadOverview();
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
    if (res.ok) await loadOverview();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("adminLoading")}
      </div>
    );
  }

  if (!data) {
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
    Math.round((data.quota.sentCount / Math.max(1, data.quota.dailyLimit)) * 100)
  );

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
            DB: {data.runtime.dbDriver}
          </span>
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-mono text-slate-700">
            Mail: {data.runtime.emailProvider}
          </span>
          <span className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 font-mono text-slate-700">
            Storage: {data.runtime.storageProvider}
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
              {t("adminQuotaTitle")} ({data.quota.dayUtc} UTC)
            </h2>
          </div>
          <span className="text-sm font-semibold text-navy-900">
            {data.quota.sentCount} / {data.quota.dailyLimit} {t("adminQuotaSent")}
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
          {data.quota.remaining} {t("adminQuotaRemaining")}
        </p>
      </section>

      {/* Domain Allow/Blocklist Manager */}
      <section className="card p-6 space-y-5">
        <h2 className="font-semibold text-navy-900 flex items-center gap-2">
          <Shield className="h-5 w-5 text-navy-900" />
          {t("adminDomainsTitle")} ({data.domains.length})
        </h2>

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

        <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 sticky top-0">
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
              {data.domains.map((d) => (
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
      </section>

      {/* Users RBAC */}
      <section className="card p-6 space-y-4">
        <h2 className="font-semibold text-navy-900">
          {t("adminUsersTitle")} ({data.users.length})
        </h2>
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
              {data.users.map((u) => (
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
      </section>

      {/* Audit Logs */}
      <section className="card p-6 space-y-4">
        <h2 className="font-semibold text-navy-900">{t("adminAuditTitle")}</h2>
        <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 sticky top-0">
              <tr>
                <th className="px-4 py-2 font-semibold">{t("adminThTime")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThAction")}</th>
                <th className="px-4 py-2 font-semibold">{t("adminThTarget")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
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
      </section>
    </div>
  );
}
