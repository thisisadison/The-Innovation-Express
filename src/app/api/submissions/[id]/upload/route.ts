import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { canAccessSubmission, requireApiUser } from "@/lib/auth/guards";
import {
  generateManuscriptKey,
  getStorageProviderName,
  saveCloudflareKvObject,
  saveLocalObject,
} from "@/lib/storage/provider";
import {
  getMaxManuscriptSizeBytes,
  validateMagicBytes,
  validateManuscriptMeta,
} from "@/lib/storage/validation";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const provider = getStorageProviderName();
  if (provider !== "local" && provider !== "cloudflare-kv") {
    return NextResponse.json(
      { error: "Use /upload-url for direct S3/R2 uploads." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        authorId: schema.submissions.authorId,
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

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const maxSizeBytes = getMaxManuscriptSizeBytes(provider);
    const meta = validateManuscriptMeta(file.name, file.size, maxSizeBytes);
    if (!meta.ok || !meta.extension || !meta.mime || !meta.safeFilename) {
      return NextResponse.json({ error: meta.error }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const magic = validateMagicBytes(bytes, meta.extension);
    if (!magic.ok) {
      return NextResponse.json({ error: magic.error }, { status: 400 });
    }

    const key = generateManuscriptKey(id, meta.extension);
    if (provider === "cloudflare-kv") {
      await saveCloudflareKvObject(key, bytes);
    } else {
      await saveLocalObject(key, bytes);
    }

    await db
      .update(schema.submissions)
      .set({
        manuscriptKey: key,
        manuscriptFilename: meta.safeFilename,
        manuscriptSizeBytes: bytes.byteLength,
        manuscriptMime: meta.mime,
        updatedAt: new Date(),
      })
      .where(eq(schema.submissions.id, id));

    await writeAuditLog({
      actorId: auth.user.id,
      action: "SUBMISSION_MANUSCRIPT_UPLOADED",
      targetType: "submission",
      targetId: id,
      metadata: {
        filename: meta.safeFilename,
        sizeBytes: bytes.byteLength,
        storage: provider,
      },
    });

    return NextResponse.json({
      uploaded: true,
      filename: meta.safeFilename,
      sizeBytes: bytes.byteLength,
      mime: meta.mime,
    });
  } catch (err) {
    console.error("POST /api/submissions/[id]/upload error:", err);
    return NextResponse.json(
      { error: "Unable to upload manuscript." },
      { status: 500 }
    );
  }
}
