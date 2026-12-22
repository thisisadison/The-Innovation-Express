import type { ScreeningResult, SubmissionStatus } from "@/db/schema";

export interface ScreeningInput {
  id: string;
  journalSlug: string;
  title: string;
  abstract: string;
  significancePitch: string;
}

/**
 * Stage-2 automated plausibility / scope / ethics screening seam.
 *
 * In Stage 1 (institutional email verification only), this records a clean
 * bypass result and advances `SUBMITTED -> IN_TRIAGE`.
 *
 * In Stage 2, replace this body with:
 * - LLM scientific plausibility & scope check (flagging crank claims)
 * - OpenAlex / ORCID author signal enrichment
 * - Optional webhook to Innovation Dashboard's Ethics Pre-Check & ModernBERT AI Detection
 */
export async function runAutomatedScreening(
  _submission: ScreeningInput
): Promise<{ nextStatus: SubmissionStatus; result: ScreeningResult }> {
  return {
    nextStatus: "IN_TRIAGE",
    result: {
      stage: "stage1_bypass",
      passed: true,
      flags: [],
      notes: "Stage 1 active: verified institutional email passed directly to editorial triage.",
      checkedAt: new Date().toISOString(),
    },
  };
}
