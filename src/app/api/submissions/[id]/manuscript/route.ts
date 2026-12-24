import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import {
  canAccessSubmission,
  requireApiRole,
  requireApiUser,
} from "@/lib/auth/guards";
import {
  createPresignedDownloadUrl,
  deleteStoredObject,
  getStorageProviderName,
  readCloudflareKvObject,
  readLocalObject,
} from "@/lib/storage/provider";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        authorId: schema.submissions.authorId,
        manuscriptKey: schema.submissions.manuscriptKey,
        manuscriptFilename: schema.submissions.manuscriptFilename,
        manuscriptMime: schema.submissions.manuscriptMime,
      })
      .from(schema.submissions)
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const sub = rows[0];
    if (!sub) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }
    if (!canAccessSubmission(auth.user, sub.authorId)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    if (!sub.manuscriptKey || !sub.manuscriptFilename) {
      return NextResponse.json(
        { error: "No manuscript file attached to this submission." },
        { status: 404 }
      );
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action: "SUBMISSION_MANUSCRIPT_DOWNLOADED",
      targetType: "submission",
      targetId: id,
      metadata: { filename: sub.manuscriptFilename },
    });

    const provider = getStorageProviderName();
    if (provider === "s3") {
      const signed = await createPresignedDownloadUrl(
        sub.manuscriptKey,
        sub.manuscriptFilename
      );
      return NextResponse.redirect(signed.downloadUrl, 302);
    }

    const safeName = sub.manuscriptFilename.replace(/"/g, "");
    if (provider === "cloudflare-kv") {
      const kvFile = await readCloudflareKvObject(sub.manuscriptKey);
      if (!kvFile) {
        return NextResponse.json(
          { error: "Manuscript file not found in storage." },
          { status: 404 }
        );
      }
      return new NextResponse(new Uint8Array(kvFile.bytes), {
        status: 200,
        headers: {
          "Content-Type": sub.manuscriptMime || "application/octet-stream",
          "Content-Length": String(kvFile.size),
          "Content-Disposition": `attachment; filename="${safeName}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }

    const file = await readLocalObject(sub.manuscriptKey);
    return new NextResponse(new Uint8Array(file.bytes), {
      status: 200,
      headers: {
        "Content-Type": sub.manuscriptMime || "application/octet-stream",
        "Content-Length": String(file.size),
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/submissions/[id]/manuscript error:", err);
    return NextResponse.json(
      { error: "Unable to download manuscript file." },
      { status: 500 }
    );
  }
}

/**
 * Purges the stored manuscript file to reclaim storage quota while preserving
 * the submission metadata and triage history. Restricted to EDITOR and ADMIN.
 */
export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["EDITOR", "ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        title: schema.submissions.title,
        manuscriptKey: schema.submissions.manuscriptKey,
        manuscriptFilename: schema.submissions.manuscriptFilename,
        manuscriptSizeBytes: schema.submissions.manuscriptSizeBytes,
      })
      .from(schema.submissions)
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const sub = rows[0];
    if (!sub) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }
    if (!sub.manuscriptKey) {
      return NextResponse.json(
        { error: "No manuscript file is attached to this submission." },
        { status: 404 }
      );
    }

    await deleteStoredObject(sub.manuscriptKey);

    await db
      .update(schema.submissions)
      .set({
        manuscriptKey: null,
        manuscriptFilename: null,
        manuscriptSizeBytes: null,
        manuscriptMime: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.submissions.id, id));

    await writeAuditLog({
      actorId: auth.user.id,
      action: "SUBMISSION_MANUSCRIPT_PURGED",
      targetType: "submission",
      targetId: id,
      metadata: {
        title: sub.title,
        filename: sub.manuscriptFilename,
        freedBytes: sub.manuscriptSizeBytes,
        storage: getStorageProviderName(),
      },
    });

    return NextResponse.json({ purged: true, id });
  } catch (err) {
    console.error("DELETE /api/submissions/[id]/manuscript error:", err);
    return NextResponse.json(
      { error: "Unable to purge manuscript file." },
      { status: 500 }
    );
  }
}
