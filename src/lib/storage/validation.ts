export const MAX_MANUSCRIPT_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB (local / S3 / R2)
export const MAX_KV_MANUSCRIPT_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB (Cloudflare Workers KV free tier)

export function getMaxManuscriptSizeBytes(provider?: string): number {
  const name = (provider ?? process.env.STORAGE_PROVIDER ?? "local").toLowerCase();
  if (name === "cloudflare-kv") return MAX_KV_MANUSCRIPT_SIZE_BYTES;
  return MAX_MANUSCRIPT_SIZE_BYTES;
}

export const ALLOWED_MANUSCRIPT_EXTENSIONS = [".pdf", ".docx"] as const;
export type AllowedExtension = (typeof ALLOWED_MANUSCRIPT_EXTENSIONS)[number];

export const PDF_MIME = "application/pdf";
export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK\x03\x04 (DOCX is a ZIP container)

export function sanitizeFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() || "manuscript";
  const cleaned = base
    .replace(/[\u0000-\u001F\u007F<>:"|?*]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120);
  return cleaned || "manuscript.pdf";
}

export function getAllowedExtension(filename: string): AllowedExtension | null {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".pdf")) return ".pdf";
  if (lower.endsWith(".docx")) return ".docx";
  return null;
}

export function validateManuscriptMeta(
  filename: string,
  sizeBytes: number,
  maxBytes: number = MAX_MANUSCRIPT_SIZE_BYTES
): {
  ok: boolean;
  extension?: AllowedExtension;
  mime?: string;
  safeFilename?: string;
  error?: string;
} {
  if (!filename || typeof filename !== "string") {
    return { ok: false, error: "Filename is required." };
  }

  const extension = getAllowedExtension(filename);
  if (!extension) {
    return {
      ok: false,
      error: "Only .pdf and .docx manuscript files are accepted.",
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: "Manuscript file cannot be empty." };
  }

  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `Manuscript file exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
    };
  }

  return {
    ok: true,
    extension,
    mime: extension === ".pdf" ? PDF_MIME : DOCX_MIME,
    safeFilename: sanitizeFilename(filename),
  };
}

function startsWithBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

/**
 * Verifies file contents match expected PDF/DOCX magic bytes (not just filename extension).
 */
export function validateMagicBytes(
  bytes: Uint8Array,
  extension: AllowedExtension
): { ok: boolean; error?: string } {
  if (extension === ".pdf") {
    if (!startsWithBytes(bytes, PDF_MAGIC)) {
      return {
        ok: false,
        error: "File content does not match a valid PDF document (%PDF- header missing).",
      };
    }
    return { ok: true };
  }

  if (extension === ".docx") {
    if (!startsWithBytes(bytes, ZIP_MAGIC)) {
      return {
        ok: false,
        error: "File content does not match a valid DOCX archive (ZIP header missing).",
      };
    }
    return { ok: true };
  }

  return { ok: false, error: "Unsupported file extension." };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
