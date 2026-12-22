"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Upload } from "lucide-react";
import { JOURNALS } from "@/lib/journals";
import { formatBytes, MAX_MANUSCRIPT_SIZE_BYTES } from "@/lib/storage/validation";

export default function SubmitPage() {
  const router = useRouter();
  const [journalSlug, setJournalSlug] = useState("innovation-astronomy");
  const [title, setTitle] = useState("");
  const [abstract, setAbstract] = useState("");
  const [significancePitch, setSignificancePitch] = useState("");
  const [coAuthors, setCoAuthors] = useState("");
  const [orcid, setOrcid] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function uploadManuscriptForSubmission(submissionId: string, selectedFile: File) {
    setProgress("Preparing private manuscript upload...");
    const metaRes = await fetch(`/api/submissions/${submissionId}/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: selectedFile.name,
        sizeBytes: selectedFile.size,
      }),
    });
    const metaData = await metaRes.json();
    if (!metaRes.ok) {
      throw new Error(metaData.error || "Unable to prepare manuscript upload.");
    }

    setProgress("Uploading manuscript...");
    if (metaData.mode === "s3") {
      // Direct browser -> R2/S3 pre-signed PUT upload (bypasses serverless body limit)
      const putRes = await fetch(metaData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": metaData.contentType },
        body: selectedFile,
      });
      if (!putRes.ok) {
        throw new Error("Direct cloud upload failed. Please try again.");
      }
      return;
    }

    // Local storage multipart upload (validates PDF/DOCX magic bytes server-side)
    const form = new FormData();
    form.set("file", selectedFile);
    const upRes = await fetch(metaData.uploadEndpoint, {
      method: "POST",
      body: form,
    });
    const upData = await upRes.json();
    if (!upRes.ok) {
      throw new Error(upData.error || "Manuscript upload failed.");
    }
  }

  async function submitForm(submitImmediately: boolean, e: FormEvent) {
    e.preventDefault();
    setError(null);
    setProgress(null);

    if (file && file.size > MAX_MANUSCRIPT_SIZE_BYTES) {
      setError("Manuscript file exceeds the 25 MB limit.");
      return;
    }

    setLoading(true);
    try {
      setProgress(submitImmediately ? "Creating submission..." : "Saving draft...");
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          journalSlug,
          title,
          abstract,
          significancePitch,
          coAuthors: coAuthors || undefined,
          orcid: orcid || undefined,
          submitImmediately: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save submission.");
      }

      const submissionId: string = data.submission.id;

      if (file) {
        await uploadManuscriptForSubmission(submissionId, file);
      }

      if (submitImmediately) {
        setProgress("Submitting to editorial triage...");
        const subRes = await fetch(`/api/submissions/${submissionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "SUBMIT" }),
        });
        const subData = await subRes.json();
        if (!subRes.ok) {
          throw new Error(subData.error || "Unable to finalize submission.");
        }
      }

      router.push(`/submissions/${submissionId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
      setProgress(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-900 mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Submissions
      </Link>

      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold text-navy-900">
          New Fast-Track Submission
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Submit a concise breakthrough pitch and private manuscript directly to
          editors for accelerated triage.
        </p>
      </div>

      <form
        onSubmit={(e) => submitForm(true, e)}
        className="card p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {progress && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            {progress}
          </div>
        )}

        <div>
          <label
            htmlFor="journalSlug"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Target Journal
          </label>
          <select
            id="journalSlug"
            className="input-field"
            value={journalSlug}
            onChange={(e) => setJournalSlug(e.target.value)}
          >
            {JOURNALS.map((j) => (
              <option key={j.slug} value={j.slug}>
                {j.name} — {j.focus}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="title"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Manuscript Title
          </label>
          <input
            id="title"
            type="text"
            required
            minLength={5}
            maxLength={300}
            className="input-field"
            placeholder="e.g., Direct detection of high-redshift galaxy outflows with..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="abstract"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Abstract
          </label>
          <textarea
            id="abstract"
            required
            minLength={30}
            maxLength={5000}
            rows={5}
            className="input-field"
            placeholder="Provide a clear summary of methods, core findings, and data..."
            value={abstract}
            onChange={(e) => setAbstract(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="significancePitch"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Significance &amp; Fast-Track Pitch
          </label>
          <textarea
            id="significancePitch"
            required
            minLength={20}
            maxLength={2000}
            rows={3}
            className="input-field"
            placeholder="In one paragraph, explain why this work is timely, novel, and merits accelerated attention."
            value={significancePitch}
            onChange={(e) => setSignificancePitch(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="coAuthors"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Co-Authors <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="coAuthors"
              type="text"
              className="input-field"
              placeholder="Names and affiliations"
              value={coAuthors}
              onChange={(e) => setCoAuthors(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="orcid"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Corresponding Author ORCID{" "}
              <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="orcid"
              type="text"
              className="input-field"
              placeholder="0000-0000-0000-0000"
              value={orcid}
              onChange={(e) => setOrcid(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Manuscript File (PDF or DOCX, max 25 MB)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-blue-500 hover:bg-blue-50/30">
            <Upload className="h-6 w-6 text-slate-400 mb-2" />
            {file ? (
              <div className="text-sm">
                <span className="font-semibold text-navy-900">{file.name}</span>{" "}
                <span className="text-slate-500">({formatBytes(file.size)})</span>
              </div>
            ) : (
              <div className="text-sm text-slate-600">
                Click to select a <strong>.pdf</strong> or <strong>.docx</strong>{" "}
                manuscript
              </div>
            )}
            <p className="mt-1 text-xs text-slate-400">
              Stored privately. Magic-byte verified on upload.
            </p>
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={loading}
            onClick={(e) => submitForm(false, e)}
            className="btn-secondary"
          >
            Save as Draft
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Submit Fast-Track"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
