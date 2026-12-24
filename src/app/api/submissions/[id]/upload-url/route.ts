import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { canAccessSubmission, requireApiUser } from "@/lib/auth/guards";
import {
  createPresignedUploadUrl,
  generateManuscriptKey,
  getStorageProviderName,
} from "@/lib/storage/provider";
import {
  getMaxManuscriptSizeBytes,
  validateManuscriptMeta,
} from "@/lib/storage/validation";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uploadUrlSchema = z.object({
  filename: z.string().min(1).max(200),
  sizeBytes: z.number().int().positive(),
});

/**
 * Returns upload instructions depending on `STORAGE_PROVIDER`:
 * - `s3`: 5-minute pre-signed PUT URL directly to R2/S3 (bypasses serverless body limits)
 * - `local`: instructs client to POST multipart form to `/api/submissions/[id]/upload`
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = uploadUrlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Filename and valid file size are required." },
      { status: 400 }
    );
  }

  const provider = getStorageProviderName();
  const maxSizeBytes = getMaxManuscriptSizeBytes(provider);
  const meta = validateManuscriptMeta(
    parsed.data.filename,
    parsed.data.sizeBytes,
    maxSizeBytes
  );
  if (!meta.ok || !meta.extension || !meta.mime || !meta.safeFilename) {
    return NextResponse.json({ error: meta.error }, { status: 400 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        authorId: schema.submissions.authorId,
        status: schema.submissions.status,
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

    if (provider === "local" || provider === "cloudflare-kv") {
      return NextResponse.json({
        mode: provider,
        uploadEndpoint: `/api/submissions/${id}/upload`,
        maxSizeBytes,
      });
    }

    const key = generateManuscriptKey(id, meta.extension);
    const signed = await createPresignedUploadUrl(
      key,
      meta.mime,
      parsed.data.sizeBytes
    );

    await db
      .update(schema.submissions)
      .set({
        manuscriptKey: key,
        manuscriptFilename: meta.safeFilename,
        manuscriptSizeBytes: parsed.data.sizeBytes,
        manuscriptMime: meta.mime,
        updatedAt: new Date(),
      })
      .where(eq(schema.submissions.id, id));

    return NextResponse.json({
      mode: "s3",
      uploadUrl: signed.uploadUrl,
      expiresInSeconds: signed.expiresInSeconds,
      contentType: meta.mime,
      key,
    });
  } catch (err) {
    console.error("POST /api/submissions/[id]/upload-url error:", err);
    return NextResponse.json(
      { error: "Unable to prepare manuscript upload." },
      { status: 500 }
    );
  }
}
