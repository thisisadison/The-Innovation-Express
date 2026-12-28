import type { SubmissionStatus, UserRole } from "@/db/schema";

export const EDITOR_TRIAGE_TARGETS = [
  "FAST_TRACKED",
  "TRANSFER",
  "STANDARD_TRACK",
  "DECLINED",
] as const;

export type EditorTriageTarget = (typeof EDITOR_TRIAGE_TARGETS)[number];

/**
 * Explicit submission lifecycle state machine.
 * Stage 1 advances `SUBMITTED -> IN_TRIAGE` via `src/lib/screening.ts`.
 * Stage 2 can intercept `SUBMITTED -> SCREENING -> IN_TRIAGE` asynchronously.
 */
export const ALLOWED_TRANSITIONS: Record<SubmissionStatus, SubmissionStatus[]> = {
  DRAFT: ["DRAFT", "SUBMITTED"],
  SUBMITTED: ["SCREENING", "IN_TRIAGE"],
  SCREENING: ["IN_TRIAGE", "DECLINED"],
  IN_TRIAGE: ["FAST_TRACKED", "TRANSFER", "STANDARD_TRACK", "DECLINED"],
  FAST_TRACKED: ["TRANSFER", "DECLINED"],
  TRANSFER: ["FAST_TRACKED", "STANDARD_TRACK", "DECLINED"],
  STANDARD_TRACK: ["FAST_TRACKED", "DECLINED"],
  DECLINED: ["IN_TRIAGE"],
};

export function canTransition(
  from: SubmissionStatus,
  to: SubmissionStatus,
  actorRole: UserRole
): boolean {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) return false;

  if (actorRole === "AUTHOR") {
    return from === "DRAFT" && (to === "DRAFT" || to === "SUBMITTED");
  }

  // EDITOR or ADMIN
  return actorRole === "EDITOR" || actorRole === "ADMIN";
}

export function getStatusLabel(status: SubmissionStatus): string {
  switch (status) {
    case "DRAFT":
      return "Draft";
    case "SUBMITTED":
      return "Submitted";
    case "SCREENING":
      return "Screening";
    case "IN_TRIAGE":
      return "Under Review";
    case "FAST_TRACKED":
      return "Fast-Tracked";
    case "TRANSFER":
      return "Transfer Recommended";
    case "STANDARD_TRACK":
      return "Standard Track";
    case "DECLINED":
      return "Declined";
  }
}

export function getStatusBadgeClass(status: SubmissionStatus): string {
  switch (status) {
    case "DRAFT":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "SUBMITTED":
    case "SCREENING":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "IN_TRIAGE":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "FAST_TRACKED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "TRANSFER":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "STANDARD_TRACK":
      return "bg-slate-100 text-slate-700 border-slate-300";
    case "DECLINED":
      return "bg-rose-50 text-rose-700 border-rose-200";
  }
}
