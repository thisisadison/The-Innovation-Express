"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import { getJournalName } from "@/lib/journals";
import { getStatusBadgeClass } from "@/lib/submissions/state";
import { useI18n } from "@/components/I18nProvider";
import { getLocalizedStatusLabel } from "@/lib/i18n/translations";
import { TranslateButton } from "@/components/TranslateButton";
import type { ScreeningResult, SubmissionStatus } from "@/db/schema";
import { formatDateTime } from "@/lib/utils";
import { formatBytes } from "@/lib/storage/validation";

interface SubmissionDetail {
  id: string;
  journalSlug: string;
  title: string;
  abstract: string;
  significancePitch: string;
  coAuthors: string | null;
  orcid: string | null;
  status: SubmissionStatus;
  hasManuscript: boolean;
  manuscriptFilename: string | null;
  manuscriptSizeBytes: number | null;
  screeningJson: ScreeningResult | null;
  triageNotes: string | null;
  triagedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  authorName: string;
  authorEmail: string;
  authorInstitution: string | null;
  authorDomain: string;
  authorDomainStatus: string;
}

export default function SubmissionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { lang, t } = useI18n();
  const [sub, setSub] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [translatedAbstract, setTranslatedAbstract] = useState<string | null>(null);
  const [translatedPitch, setTranslatedPitch] = useState<string | null>(null);
  const [translatedTitle, setTranslatedTitle] = useState<string | null>(null);
  const [translatedNotes, setTranslatedNotes] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/submissions/${params.id}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to load submission.");
        return data.submission as SubmissionDetail;
      })
      .then((item) => {
        if (active && item) setSub(item);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, router]);

  async function handleSubmitDraft() {
    if (!sub) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/submissions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SUBMIT" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to submit draft.");
      setSub((prev) => (prev ? { ...prev, ...data.submission } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("detailLoading")}
      </div>
    );
  }

  if (error || !sub) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error || "Submission not found."}
        </div>
        <Link href="/dashboard" className="btn-secondary mt-4">
          {t("backToDashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-900 mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t("backToDashboard")}
      </Link>

      <div className="card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-slate-200 pb-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                {getJournalName(sub.journalSlug)}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(sub.status)}`}
              >
                {getLocalizedStatusLabel(sub.status, lang)}
              </span>
            </div>
            <h1 className="font-serif text-2xl font-bold text-navy-900">
              {translatedTitle ?? sub.title}
            </h1>
            <TranslateButton
              text={sub.title}
              isTranslated={Boolean(translatedTitle)}
              onTranslated={setTranslatedTitle}
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                {sub.authorName} &bull; {sub.authorInstitution || sub.authorDomain} (
                {sub.authorDomain})
              </span>
              {sub.orcid && <span>&bull; ORCID: {sub.orcid}</span>}
            </div>
          </div>

          {sub.status === "DRAFT" && (
            <button
              onClick={handleSubmitDraft}
              disabled={submitting}
              className="btn-primary shrink-0"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {t("detailSubmitDraft")}
            </button>
          )}
        </div>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("detailAbstract")}
            </h2>
            <TranslateButton
              text={sub.abstract}
              isTranslated={Boolean(translatedAbstract)}
              onTranslated={setTranslatedAbstract}
            />
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
            {translatedAbstract ?? sub.abstract}
          </p>
        </section>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t("detailPitch")}
            </h2>
            <TranslateButton
              text={sub.significancePitch}
              isTranslated={Boolean(translatedPitch)}
              onTranslated={setTranslatedPitch}
            />
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800 rounded-lg bg-slate-50 border border-slate-200 p-4">
            {translatedPitch ?? sub.significancePitch}
          </p>
        </section>

        {sub.coAuthors && (
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {t("detailCoAuthors")}
            </h2>
            <p className="text-sm text-slate-700">{sub.coAuthors}</p>
          </section>
        )}

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="text-sm">
            <p className="font-medium text-navy-900">{t("detailManuscript")}</p>
            {sub.hasManuscript ? (
              <p className="text-xs text-slate-600">
                {sub.manuscriptFilename} ({formatBytes(sub.manuscriptSizeBytes || 0)})
              </p>
            ) : (
              <p className="text-xs text-slate-500">{t("detailNoFile")}</p>
            )}
          </div>
          {sub.hasManuscript && (
            <a
              href={`/api/submissions/${sub.id}/manuscript`}
              className="btn-secondary text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {t("detailDownload")}
            </a>
          )}
        </section>

        {sub.triageNotes && (
          <section className="rounded-lg border border-blue-200 bg-blue-50/60 p-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-800">
                {t("detailTriageNotes")}
              </h2>
              <TranslateButton
                text={sub.triageNotes}
                isTranslated={Boolean(translatedNotes)}
                onTranslated={setTranslatedNotes}
              />
            </div>
            <p className="text-sm text-slate-800">
              {translatedNotes ?? sub.triageNotes}
            </p>
            {sub.triagedAt && (
              <p className="mt-1 text-xs text-slate-500">
                {t("detailUpdated")} {formatDateTime(sub.triagedAt)}
              </p>
            )}
          </section>
        )}

        <div className="flex flex-wrap gap-4 border-t border-slate-200 pt-4 text-xs text-slate-500">
          <span>
            {t("detailCreated")} {formatDateTime(sub.createdAt)}
          </span>
          {sub.submittedAt && (
            <span>
              {t("detailSubmitted")} {formatDateTime(sub.submittedAt)}
            </span>
          )}
          {sub.screeningJson && (
            <span>
              {t("detailPipeline")} {sub.screeningJson.stage}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
