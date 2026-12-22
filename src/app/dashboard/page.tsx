"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getJournalName } from "@/lib/journals";
import {
  getStatusBadgeClass,
  getStatusLabel,
} from "@/lib/submissions/state";
import type { SubmissionStatus } from "@/db/schema";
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

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (meRes.status === 401) {
          router.push("/login");
          return;
        }
        const meData = await meRes.json();
        const subRes = await fetch("/api/submissions", { cache: "no-store" });
        const subData = await subRes.json();
        if (!active) return;
        setUser(meData.user);
        if (subRes.ok) setSubmissions(subData.submissions || []);
        else setError(subData.error || "Unable to load submissions.");
      } catch {
        if (active) setError("Unable to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading your portal...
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
            Welcome, {user.fullName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            {user.domainStatus === "APPROVED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified: {user.institutionName || user.verifiedDomain} (
                {user.verifiedDomain})
              </span>
            )}
            {user.domainStatus === "PENDING_REVIEW" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                Domain pending editorial review: {user.verifiedDomain}
              </span>
            )}
            {user.domainStatus === "REJECTED" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800">
                <XCircle className="h-3.5 w-3.5" />
                Domain not eligible for Fast-Track: {user.verifiedDomain}
              </span>
            )}
          </div>
        </div>

        <Link
          href="/submit"
          className={`btn-primary ${!canSubmit ? "pointer-events-none opacity-50" : ""}`}
        >
          <Plus className="h-4 w-4" />
          New Fast-Track Submission
        </Link>
      </div>

      {user.domainStatus === "PENDING_REVIEW" && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">
            Your email is verified &mdash; awaiting 1-click institutional domain approval.
          </p>
          <p className="mt-1 text-amber-800">
            Because <strong>{user.verifiedDomain}</strong> is not yet in our pre-approved
            academic list, an editor has received your request. Once approved, Fast-Track
            submission unlocks automatically for you and your colleagues.
          </p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
          <h2 className="text-sm font-semibold text-navy-900">
            Fast-Track Submissions ({submissions.length})
          </h2>
        </div>

        {submissions.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-700">
              No Fast-Track submissions yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Submit your breakthrough manuscript pitch directly to journal editors.
            </p>
            {canSubmit && (
              <Link href="/submit" className="btn-primary mt-5">
                Start a Submission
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
                      {getStatusLabel(sub.status)}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-sm font-semibold text-navy-900">
                    {sub.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {sub.submittedAt
                      ? `Submitted ${formatDateTime(sub.submittedAt)}`
                      : `Draft created ${formatDateTime(sub.createdAt)}`}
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
                  View details &rarr;
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
