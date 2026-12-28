"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileX2,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { getJournalName, JOURNALS } from "@/lib/journals";
import {
  EDITOR_TRIAGE_TARGETS,
  getStatusBadgeClass,
  type EditorTriageTarget,
} from "@/lib/submissions/state";
import { useI18n } from "@/components/I18nProvider";
import { getLocalizedStatusLabel } from "@/lib/i18n/translations";
import { TranslateButton } from "@/components/TranslateButton";
import { PaginationBar } from "@/components/PaginationBar";
import type { SubmissionStatus } from "@/db/schema";
import type { PaginationMeta } from "@/lib/pagination";
import { formatDateTime } from "@/lib/utils";

interface QueueSubmission {
  id: string;
  journalSlug: string;
  title: string;
  abstract: string;
  significancePitch: string;
  status: SubmissionStatus;
  manuscriptFilename: string | null;
  triageNotes: string | null;
  submittedAt: string | null;
  createdAt: string;
  authorName: string;
  authorEmail: string;
  authorInstitution: string | null;
  authorDomain: string;
  authorDomainStatus: string;
}

interface DomainRequestRow {
  id: string;
  domain: string;
  institutionClaimed: string;
  evidenceUrl: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  userEmail: string;
  userName: string;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
};

export default function EditorPage() {
  const router = useRouter();
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<"submissions" | "domains">("submissions");
  const [submissions, setSubmissions] = useState<QueueSubmission[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [domainRequests, setDomainRequests] = useState<DomainRequestRow[]>([]);

  // Default to ACTIVE (Under Review) so the queue stays focused as volume grows
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [journalFilter, setJournalFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [translatedPitchMap, setTranslatedPitchMap] = useState<
    Record<string, string | null>
  >({});
  const [translatedTitleMap, setTranslatedTitleMap] = useState<
    Record<string, string | null>
  >({});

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
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.status === 401) {
        router.push("/login");
        return;
      }
      const me = await meRes.json();
      if (!me.user || (me.user.role !== "EDITOR" && me.user.role !== "ADMIN")) {
        setError("Forbidden: Editor or Admin role required.");
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", "20");
      if (statusFilter) params.set("status", statusFilter);
      if (journalFilter) params.set("journalSlug", journalFilter);
      if (query) params.set("q", query);

      const [subRes, domRes] = await Promise.all([
        fetch(`/api/submissions?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/editor/domain-requests", { cache: "no-store" }),
      ]);

      const subData = await subRes.json();
      const domData = await domRes.json();
      if (subRes.ok) {
        setSubmissions(subData.submissions || []);
        setPagination(subData.pagination || DEFAULT_PAGINATION);
      }
      if (domRes.ok) setDomainRequests(domData.requests || []);
    } catch {
      setError("Unable to load editorial queue.");
    } finally {
      setLoading(false);
    }
  }, [journalFilter, page, query, router, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleTriage(id: string, target: EditorTriageTarget) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/editor/submissions/${id}/triage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: target,
          triageNotes: notesMap[id] ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to save decision.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReviewDomain(
    id: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/editor/domain-requests/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review failed.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePurgeFile(sub: QueueSubmission) {
    const confirmed = window.confirm(
      `Remove the manuscript file "${sub.manuscriptFilename}" from storage to free space?\n\nThe submission record and review history will be kept.`
    );
    if (!confirmed) return;

    setBusyId(sub.id);
    setError(null);
    try {
      const res = await fetch(`/api/submissions/${sub.id}/manuscript`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to purge file.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteSubmission(sub: QueueSubmission) {
    const confirmed = window.confirm(
      `Permanently delete "${sub.title}" and its manuscript file? This cannot be undone.`
    );
    if (!confirmed) return;

    setBusyId(sub.id);
    setError(null);
    try {
      const res = await fetch(`/api/submissions/${sub.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete submission.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  const pendingDomainCount = domainRequests.filter(
    (r) => r.status === "PENDING"
  ).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("editorLoading")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-bold text-navy-900">
          {t("editorTitle")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t("editorSub")}</p>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("submissions")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            tab === "submissions"
              ? "border-navy-900 text-navy-900"
              : "border-transparent text-slate-500 hover:text-navy-900"
          }`}
        >
          {t("editorTabSubmissions")} ({pagination.total})
        </button>
        <button
          onClick={() => setTab("domains")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition flex items-center gap-2 ${
            tab === "domains"
              ? "border-navy-900 text-navy-900"
              : "border-transparent text-slate-500 hover:text-navy-900"
          }`}
        >
          {t("editorTabDomains")}
          {pendingDomainCount > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {pendingDomainCount}
            </span>
          )}
        </button>
      </div>

      {tab === "submissions" ? (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder={t("searchPlaceholderSubmissions")}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <select
              className="input-field max-w-[220px]"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
            >
              <option value="ACTIVE">{t("filterActiveOnly")}</option>
              <option value="">{t("editorAllStatuses")}</option>
              <option value="ARCHIVED">{t("filterArchivedOnly")}</option>
              <option value="IN_TRIAGE">{getLocalizedStatusLabel("IN_TRIAGE", lang)}</option>
              <option value="FAST_TRACKED">{getLocalizedStatusLabel("FAST_TRACKED", lang)}</option>
              <option value="TRANSFER">{getLocalizedStatusLabel("TRANSFER", lang)}</option>
              <option value="STANDARD_TRACK">{getLocalizedStatusLabel("STANDARD_TRACK", lang)}</option>
              <option value="DECLINED">{getLocalizedStatusLabel("DECLINED", lang)}</option>
              <option value="DRAFT">{getLocalizedStatusLabel("DRAFT", lang)}</option>
            </select>
            <select
              className="input-field max-w-[260px]"
              value={journalFilter}
              onChange={(e) => {
                setPage(1);
                setJournalFilter(e.target.value);
              }}
            >
              <option value="">{t("editorAllJournals")}</option>
              {JOURNALS.map((j) => (
                <option key={j.slug} value={j.slug}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {submissions.length === 0 ? (
              <div className="card p-10 text-center text-sm text-slate-500">
                {t("editorNoMatches")}
              </div>
            ) : (
              submissions.map((sub) => (
                <div key={sub.id} className="card p-6 space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-blue-700">
                          {getJournalName(sub.journalSlug)}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(sub.status)}`}
                        >
                          {getLocalizedStatusLabel(sub.status, lang)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                          <ShieldCheck className="h-3 w-3" />
                          {sub.authorInstitution || sub.authorDomain} ({sub.authorDomain})
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-lg font-bold text-navy-900">
                        <Link
                          href={`/submissions/${sub.id}`}
                          className="hover:underline"
                        >
                          {translatedTitleMap[sub.id] ?? sub.title}
                        </Link>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sub.authorName} ({sub.authorEmail}) &bull;{" "}
                        {formatDateTime(sub.submittedAt || sub.createdAt)}
                      </p>
                      <div className="mt-2">
                        <TranslateButton
                          text={sub.title}
                          isTranslated={Boolean(translatedTitleMap[sub.id])}
                          onTranslated={(val) =>
                            setTranslatedTitleMap((prev) => ({
                              ...prev,
                              [sub.id]: val,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap shrink-0 items-center gap-2">
                      {sub.manuscriptFilename && (
                        <>
                          <a
                            href={`/api/submissions/${sub.id}/manuscript`}
                            className="btn-secondary text-xs"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {t("editorDownloadBtn")}
                          </a>
                          <button
                            disabled={busyId === sub.id}
                            onClick={() => handlePurgeFile(sub)}
                            title="Delete file from storage to reclaim space while keeping record"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-amber-800 shadow-sm transition hover:bg-amber-50 disabled:opacity-50"
                          >
                            <FileX2 className="h-3.5 w-3.5" />
                            {t("editorPurgeBtn")}
                          </button>
                        </>
                      )}
                      <button
                        disabled={busyId === sub.id}
                        onClick={() => handleDeleteSubmission(sub)}
                        title="Permanently delete submission and manuscript file"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-medium text-rose-700 shadow-sm transition hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("editorDeleteBtn")}
                      </button>
                    </div>
                  </div>

                  <div className="text-sm text-slate-700 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2">
                    <p>
                      <span className="font-semibold text-navy-900">
                        {t("editorPitchLabel")}{" "}
                      </span>
                      {translatedPitchMap[sub.id] ?? sub.significancePitch}
                    </p>
                    <TranslateButton
                      text={sub.significancePitch}
                      isTranslated={Boolean(translatedPitchMap[sub.id])}
                      onTranslated={(val) =>
                        setTranslatedPitchMap((prev) => ({
                          ...prev,
                          [sub.id]: val,
                        }))
                      }
                    />
                  </div>

                  {sub.status !== "DRAFT" && (
                    <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        className="input-field text-xs"
                        placeholder={t("editorNotesPlaceholder")}
                        value={notesMap[sub.id] ?? sub.triageNotes ?? ""}
                        onChange={(e) =>
                          setNotesMap((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        {EDITOR_TRIAGE_TARGETS.map((target) => (
                          <button
                            key={target}
                            disabled={busyId === sub.id || sub.status === target}
                            onClick={() => handleTriage(sub.id, target)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                              target === "FAST_TRACKED"
                                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                : target === "DECLINED"
                                  ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {getLocalizedStatusLabel(target, lang)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <PaginationBar pagination={pagination} onPageChange={setPage} />
        </>
      ) : (
        <div className="space-y-3">
          {domainRequests.length === 0 ? (
            <div className="card p-10 text-center text-sm text-slate-500">
              {t("editorNoDomainReqs")}
            </div>
          ) : (
            domainRequests.map((req) => (
              <div
                key={req.id}
                className="card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-navy-900">
                      {req.domain}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        req.status === "PENDING"
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : req.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-0.5">
                    {req.institutionClaimed}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t("editorRequestedBy")} {req.userName} ({req.userEmail}) &bull;{" "}
                    {formatDateTime(req.createdAt)}
                  </p>
                  {req.evidenceUrl && (
                    <a
                      href={req.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                    >
                      {req.evidenceUrl}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {req.status === "PENDING" && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      disabled={busyId === req.id}
                      onClick={() => handleReviewDomain(req.id, "APPROVED")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t("editorApproveBtn")}
                    </button>
                    <button
                      disabled={busyId === req.id}
                      onClick={() => handleReviewDomain(req.id, "REJECTED")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {t("editorRejectBtn")}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
