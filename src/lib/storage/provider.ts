import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { AllowedExtension } from "./validation";

export type StorageProviderName = "local" | "s3";

export function getStorageProviderName(): StorageProviderName {
  return (process.env.STORAGE_PROVIDER || "local").toLowerCase() === "s3"
    ? "s3"
    : "local";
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
