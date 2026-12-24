import { describe, expect, it } from "vitest";
import {
  canAccessSubmission,
  canDeleteSubmission,
  canSubmitFastTrack,
  hasRole,
  isAdmin,
  isEditorOrAdmin,
} from "@/lib/auth/guards";
import { canTransition } from "@/lib/submissions/state";
import { runAutomatedScreening } from "@/lib/screening";

describe("RBAC and anti-IDOR guards", () => {
  it("enforces role helpers", () => {
    expect(isEditorOrAdmin("AUTHOR")).toBe(false);
    expect(isEditorOrAdmin("EDITOR")).toBe(true);
    expect(isEditorOrAdmin("ADMIN")).toBe(true);
    expect(isAdmin("EDITOR")).toBe(false);
    expect(isAdmin("ADMIN")).toBe(true);
    expect(hasRole("AUTHOR", ["EDITOR", "ADMIN"])).toBe(false);
  });

  it("prevents IDOR across authors", () => {
    expect(canAccessSubmission({ id: "u1", role: "AUTHOR" }, "u1")).toBe(true);
    expect(canAccessSubmission({ id: "u1", role: "AUTHOR" }, "u2")).toBe(false);
    expect(canAccessSubmission({ id: "e1", role: "EDITOR" }, "u2")).toBe(true);
    expect(canAccessSubmission({ id: "a1", role: "ADMIN" }, "u2")).toBe(true);
  });

  it("requires APPROVED domain status for authors to submit", () => {
    expect(
      canSubmitFastTrack({ role: "AUTHOR", domainStatus: "APPROVED" })
    ).toBe(true);
    expect(
      canSubmitFastTrack({ role: "AUTHOR", domainStatus: "PENDING_REVIEW" })
    ).toBe(false);
    expect(
      canSubmitFastTrack({ role: "AUTHOR", domainStatus: "REJECTED" })
    ).toBe(false);
    expect(
      canSubmitFastTrack({ role: "EDITOR", domainStatus: "PENDING_REVIEW" })
    ).toBe(true);
  });

  it("allows only EDITOR and ADMIN to delete submissions or purge files", () => {
    expect(canDeleteSubmission("AUTHOR")).toBe(false);
    expect(canDeleteSubmission("EDITOR")).toBe(true);
    expect(canDeleteSubmission("ADMIN")).toBe(true);
  });
});

describe("submission state machine & Stage-2 screening seam", () => {
  it("allows authors only to save or submit drafts", () => {
    expect(canTransition("DRAFT", "SUBMITTED", "AUTHOR")).toBe(true);
    expect(canTransition("DRAFT", "DRAFT", "AUTHOR")).toBe(true);
    expect(canTransition("DRAFT", "FAST_TRACKED", "AUTHOR")).toBe(false);
    expect(canTransition("IN_TRIAGE", "FAST_TRACKED", "AUTHOR")).toBe(false);
  });

  it("allows editors/admins to triage IN_TRIAGE submissions", () => {
    expect(canTransition("IN_TRIAGE", "FAST_TRACKED", "EDITOR")).toBe(true);
    expect(canTransition("IN_TRIAGE", "TRANSFER", "EDITOR")).toBe(true);
    expect(canTransition("IN_TRIAGE", "STANDARD_TRACK", "EDITOR")).toBe(true);
    expect(canTransition("IN_TRIAGE", "DECLINED", "ADMIN")).toBe(true);
    expect(canTransition("DRAFT", "FAST_TRACKED", "EDITOR")).toBe(false);
  });

  it("passes Stage-1 screening hook cleanly to IN_TRIAGE", async () => {
    const out = await runAutomatedScreening({
      id: "sub-1",
      journalSlug: "innovation-astronomy",
      title: "Test paper",
      abstract: "Abstract text long enough for screening.",
      significancePitch: "Significance statement.",
    });
    expect(out.nextStatus).toBe("IN_TRIAGE");
    expect(out.result.passed).toBe(true);
    expect(out.result.stage).toBe("stage1_bypass");
  });
});
