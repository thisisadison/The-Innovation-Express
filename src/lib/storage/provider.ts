import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { AllowedExtension } from "./validation";

export type StorageProviderName = "local" | "cloudflare-kv" | "s3";

export function getStorageProviderName(): StorageProviderName {
  const configured = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  if (configured === "cloudflare-kv") return "cloudflare-kv";
  if (configured === "s3") return "s3";
  return "local";
}

interface KvNamespaceLike {
  put(key: string, value: ArrayBuffer | Uint8Array | string): Promise<void>;
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
}

async function getManuscriptsKv(): Promise<KvNamespaceLike> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const binding = (env as Record<string, unknown>).MANUSCRIPTS_KV as
    | KvNamespaceLike
    | undefined;
  if (!binding) {
    throw new Error(
      "MANUSCRIPTS_KV binding is missing. Configure `kv_namespaces` in wrangler.jsonc."
    );
  }
  return binding;
}

export async function saveCloudflareKvObject(
  key: string,
  data: Uint8Array
): Promise<void> {
  const kv = await getManuscriptsKv();
  await kv.put(key, data);
}

export async function readCloudflareKvObject(key: string): Promise<{
  bytes: Uint8Array;
  size: number;
} | null> {
  const kv = await getManuscriptsKv();
  const buf = await kv.get(key, "arrayBuffer");
  if (!buf) return null;
  const bytes = new Uint8Array(buf);
  return { bytes, size: bytes.byteLength };
}

export function generateManuscriptKey(
  submissionId: string,
  extension: AllowedExtension
): string {
  return `submissions/${submissionId}/${randomUUID()}${extension}`;
}

function getLocalRoot(): string {
  return path.resolve(process.env.LOCAL_UPLOAD_DIR || "./data/uploads");
}

function resolveSafeLocalPath(key: string): string {
  if (key.includes("..") || path.isAbsolute(key)) {
    throw new Error("Invalid storage key.");
  }
  const root = getLocalRoot();
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("Storage key escapes upload directory.");
  }
  return full;
}

function getS3Client(): { client: S3Client; bucket: string } {
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "S3 storage is not fully configured (S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)."
    );
  }

  const client = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

export async function saveLocalObject(
  key: string,
  data: Uint8Array
): Promise<void> {
  const fullPath = resolveSafeLocalPath(key);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, data);
}

export async function readLocalObject(key: string): Promise<{
  bytes: Buffer;
  size: number;
}> {
  const fullPath = resolveSafeLocalPath(key);
  const info = await stat(fullPath);
  const bytes = await readFile(fullPath);
  return { bytes, size: info.size };
}

export async function createPresignedUploadUrl(
  key: string,
  contentType: string,
  contentLength: number
): Promise<{ uploadUrl: string; expiresInSeconds: number }> {
  const { client, bucket } = getS3Client();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  });
  const expiresInSeconds = 300; // 5 minutes
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });
  return { uploadUrl, expiresInSeconds };
}

export async function createPresignedDownloadUrl(
  key: string,
  filename: string
): Promise<{ downloadUrl: string; expiresInSeconds: number }> {
  const { client, bucket } = getS3Client();
  const safeName = filename.replace(/"/g, "");
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${safeName}"`,
  });
  const expiresInSeconds = 60; // 60 seconds
  const downloadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });
  return { downloadUrl, expiresInSeconds };
}

/**
 * Deletes a stored manuscript object from the active storage backend
 * (`cloudflare-kv`, `s3`, or `local`). Silently ignores missing local files.
 */
export async function deleteStoredObject(key: string): Promise<void> {
  const provider = getStorageProviderName();

  if (provider === "cloudflare-kv") {
    const kv = await getManuscriptsKv();
    await kv.delete(key);
    return;
  }

  if (provider === "s3") {
    const { client, bucket } = getS3Client();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return;
  }

  const fullPath = resolveSafeLocalPath(key);
  try {
    await unlink(fullPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}
