"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileText,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getJournalName } from "@/lib/journals";
import { getStatusBadgeClass } from "@/lib/submissions/state";
import { useI18n } from "@/components/I18nProvider";
import { getLocalizedStatusLabel } from "@/lib/i18n/translations";
import { PaginationBar } from "@/components/PaginationBar";
import type { SubmissionStatus } from "@/db/schema";
import type { PaginationMeta } from "@/lib/pagination";
import { formatDateTime } from "@/lib/utils";
import { formatBytes } from "@/lib/storage/validation";

interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: "AUTHOR" | "EDITOR" | "ADMIN";
  institutionName: string | null;
  verifiedDomain: string;
  domainStatus: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
}

interface SubmissionRow {
  id: string;
  journalSlug: string;
  title: string;
  status: SubmissionStatus;
  manuscriptFilename: string | null;
  manuscriptSizeBytes: number | null;
  triageNotes: string | null;
  submittedAt: string | null;
  createdAt: string;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  total: 0,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
};

export default function DashboardPage() {
  const router = useRouter();
  const { lang, t } = useI18n();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      if (!user) {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (meRes.status === 401) {
          router.push("/login");
          return;
        }
        const meData = await meRes.json();
        setUser(meData.user);
      }

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "10");
      if (statusFilter) params.set("status", statusFilter);
      if (query) params.set("q", query);

      const subRes = await fetch(`/api/submissions?${params.toString()}`, {
        cache: "no-store",
      });
      const subData = await subRes.json();
      if (subRes.ok) {
        setSubmissions(subData.submissions || []);
        setPagination(subData.pagination || DEFAULT_PAGINATION);
      } else {
        setError(subData.error || "Unable to load submissions.");
      }
    } catch {
      setError("Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [page, query, router, statusFilter, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading && !user) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("dashLoading")}
      </div>
    );
  }

  if (!user) return null;

  const canSubmit =
    user.role === "EDITOR" ||
    user.role === "ADMIN" ||
    user.domainStatus === "APPROVED";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="font-serif text-3xl font-bold text-navy-900">
            {t("dashWelcome")} {user.fullName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            {user.domainStatus === "APPROVED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t("dashVerifiedPrefix")} {user.institutionName || user.verifiedDomain} (
                {user.verifiedDomain})
              </span>
            )}
            {user.domainStatus === "PENDING_REVIEW" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                {t("dashPendingPrefix")} {user.verifiedDomain}
              </span>
            )}
            {user.domainStatus === "REJECTED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800">
                <XCircle className="h-3.5 w-3.5" />
                {t("dashRejectedPrefix")} {user.verifiedDomain}
              </span>
            )}
          </div>
        </div>

        <Link
          href="/submit"
          className={`btn-primary ${!canSubmit ? "pointer-events-none opacity-50" : ""}`}
        >
          <Plus className="h-4 w-4" />
          {t("dashNewBtn")}
        </Link>
      </div>

      {user.domainStatus === "PENDING_REVIEW" && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">{t("dashPendingBannerTitle")}</p>
          <p className="mt-1 text-amber-800">{t("dashPendingBannerBody")}</p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-navy-900">
            {t("dashListTitle")} ({pagination.total})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field py-1.5 pl-9 text-xs"
                placeholder={t("searchPlaceholderSubmissions")}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <select
              className="input-field py-1.5 text-xs w-auto min-w-[130px]"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
            >
              <option value="">{t("editorAllStatuses")}</option>
              <option value="ACTIVE">{t("filterActiveOnly")}</option>
              <option value="ARCHIVED">{t("filterArchivedOnly")}</option>
              <option value="DRAFT">{getLocalizedStatusLabel("DRAFT", lang)}</option>
              <option value="FAST_TRACKED">{getLocalizedStatusLabel("FAST_TRACKED", lang)}</option>
              <option value="DECLINED">{getLocalizedStatusLabel("DECLINED", lang)}</option>
            </select>
          </div>
        </div>

        {submissions.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-700">
              {t("dashEmptyTitle")}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t("dashEmptySub")}</p>
            {canSubmit && !query && !statusFilter && (
              <Link href="/submit" className="btn-primary mt-5">
                {t("dashStartBtn")}
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {submissions.map((sub) => (
              <Link
                key={sub.id}
                href={`/submissions/${sub.id}`}
                className="flex flex-col gap-3 px-6 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-blue-700">
                      {getJournalName(sub.journalSlug)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(sub.status)}`}
                    >
                      {getLocalizedStatusLabel(sub.status, lang)}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-sm font-semibold text-navy-900">
                    {sub.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {sub.submittedAt
                      ? `${t("dashSubmittedPrefix")} ${formatDateTime(sub.submittedAt)}`
                      : `${t("dashDraftPrefix")} ${formatDateTime(sub.createdAt)}`}
                    {sub.manuscriptFilename && (
                      <>
                        {" "}
                        &bull; {sub.manuscriptFilename} (
                        {formatBytes(sub.manuscriptSizeBytes || 0)})
                      </>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-blue-600">
                  {t("dashViewDetails")}
                </span>
              </Link>
            ))}
          </div>
        )}

        {pagination.total > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/50 px-6 pb-3">
            <PaginationBar pagination={pagination} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
}
