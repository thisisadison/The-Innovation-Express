import { NextResponse } from "next/server";
import type { UserRole } from "@/db/schema";
import { getCurrentUser, type SessionUser } from "./session";

export function isEditorOrAdmin(role: UserRole): boolean {
  return role === "EDITOR" || role === "ADMIN";
}

export function isAdmin(role: UserRole): boolean {
  return role === "ADMIN";
}

export function hasRole(userRole: UserRole, allowed: UserRole[]): boolean {
  return allowed.includes(userRole);
}

/**
 * Anti-IDOR helper: checks whether a user may access/download a submission.
 */
export function canAccessSubmission(
  user: Pick<SessionUser, "id" | "role">,
  authorId: string
): boolean {
  return isEditorOrAdmin(user.role) || user.id === authorId;
}

export function canSubmitFastTrack(
  user: Pick<SessionUser, "role" | "domainStatus">
): boolean {
  return isEditorOrAdmin(user.role) || user.domainStatus === "APPROVED";
}

/**
 * Only EDITOR and ADMIN roles may purge manuscript files or delete submissions.
 */
export function canDeleteSubmission(role: UserRole): boolean {
  return isEditorOrAdmin(role);
}

export async function requireApiUser(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { user, error: null };
}

export async function requireApiRole(allowed: UserRole[]): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;
  if (!hasRole(result.user.role, allowed)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Forbidden: insufficient role permissions." },
        { status: 403 }
      ),
    };
  }
  return result;
}
