import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/i18n/translations";
import {
  chunkTextForTranslation,
  detectLikelyLanguage,
} from "@/lib/i18n/translate-text";

describe("bilingual EN/ZH dictionary", () => {
  it("keeps 100% key parity between en and zh with non-empty strings", () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const zhKeys = Object.keys(TRANSLATIONS.zh).sort();
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const k = key as keyof typeof TRANSLATIONS.en;
      expect(TRANSLATIONS.en[k].trim().length, `empty en key: ${key}`).toBeGreaterThan(0);
      expect(TRANSLATIONS.zh[k].trim().length, `empty zh key: ${key}`).toBeGreaterThan(0);
    }
  });
});

describe("translate-text helpers", () => {
  it("detects Chinese vs English text accurately", () => {
    expect(detectLikelyLanguage("Direct detection of exoplanet atmospheres")).toBe("en");
    expect(detectLikelyLanguage("通过詹姆斯·韦伯望远镜直接探测系外行星大气层")).toBe("zh");
    expect(detectLikelyLanguage("关于 The Innovation 的快速投稿与审稿说明")).toBe("zh");
    expect(detectLikelyLanguage("Study conducted at CAS (中国科学院) using JWST data")).toBe("en");
  });

  it("chunks long paragraphs under maxChars without losing content", () => {
    const text = [
      "First sentence of a very long astrophysics abstract. ".repeat(12).trim(),
      "Second paragraph covering spectroscopic findings. ".repeat(10).trim(),
    ].join("\n\n");

    const chunks = chunkTextForTranslation(text, 420);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(420);
    }
    expect(chunks.join(" ")).toContain("First sentence");
    expect(chunks.join(" ")).toContain("Second paragraph");
  });
});
