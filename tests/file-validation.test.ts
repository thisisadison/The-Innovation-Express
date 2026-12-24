import { describe, expect, it } from "vitest";
import {
  formatBytes,
  getMaxManuscriptSizeBytes,
  MAX_KV_MANUSCRIPT_SIZE_BYTES,
  MAX_MANUSCRIPT_SIZE_BYTES,
  sanitizeFilename,
  validateMagicBytes,
  validateManuscriptMeta,
} from "@/lib/storage/validation";

describe("manuscript file validation", () => {
  it("accepts valid PDF and DOCX metadata within 25 MB", () => {
    const pdf = validateManuscriptMeta("paper.pdf", 1024 * 500);
    expect(pdf.ok).toBe(true);
    expect(pdf.extension).toBe(".pdf");

    const docx = validateManuscriptMeta("manuscript.DOCX", 2048);
    expect(docx.ok).toBe(true);
    expect(docx.extension).toBe(".docx");
  });

  it("applies 15 MB cap for cloudflare-kv and 25 MB cap for local/s3", () => {
    expect(getMaxManuscriptSizeBytes("cloudflare-kv")).toBe(
      MAX_KV_MANUSCRIPT_SIZE_BYTES
    );
    expect(getMaxManuscriptSizeBytes("local")).toBe(MAX_MANUSCRIPT_SIZE_BYTES);
    expect(getMaxManuscriptSizeBytes("s3")).toBe(MAX_MANUSCRIPT_SIZE_BYTES);

    const sixteenMb = 16 * 1024 * 1024;
    expect(
      validateManuscriptMeta(
        "paper.pdf",
        sixteenMb,
        getMaxManuscriptSizeBytes("cloudflare-kv")
      ).ok
    ).toBe(false);
    expect(
      validateManuscriptMeta(
        "paper.pdf",
        sixteenMb,
        getMaxManuscriptSizeBytes("s3")
      ).ok
    ).toBe(true);
  });

  it("rejects unsupported extensions, empty files, and oversized files", () => {
    expect(validateManuscriptMeta("malware.exe", 1024).ok).toBe(false);
    expect(validateManuscriptMeta("notes.txt", 1024).ok).toBe(false);
    expect(validateManuscriptMeta("paper.pdf", 0).ok).toBe(false);
    expect(
      validateManuscriptMeta("huge.pdf", MAX_MANUSCRIPT_SIZE_BYTES + 1).ok
    ).toBe(false);
  });

  it("verifies magic bytes for PDF and DOCX and rejects disguised content", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
    expect(validateMagicBytes(pdfBytes, ".pdf").ok).toBe(true);
    expect(validateMagicBytes(pdfBytes, ".docx").ok).toBe(false);

    const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]); // PK\x03\x04
    expect(validateMagicBytes(zipBytes, ".docx").ok).toBe(true);
    expect(validateMagicBytes(zipBytes, ".pdf").ok).toBe(false);

    const htmlBytes = new TextEncoder().encode("<html>evil</html>");
    expect(validateMagicBytes(htmlBytes, ".pdf").ok).toBe(false);
  });

  it("sanitizes path traversal and formats bytes", () => {
    expect(sanitizeFilename("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(formatBytes(1024 * 1024 * 2)).toBe("2.0 MB");
  });
});
