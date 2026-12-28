export type ShortLang = "en" | "zh";

export interface TranslateResult {
  translatedText: string;
  sourceLang: ShortLang;
  targetLang: ShortLang;
  provider: "deepl" | "mymemory";
}

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/g;
const ALPHA_RE = /[A-Za-z]/g;

/**
 * Heuristic check to detect whether input text is predominantly Chinese or English.
 */
export function detectLikelyLanguage(text: string): ShortLang {
  const cjkMatches = text.match(CJK_RE)?.length ?? 0;
  const alphaMatches = text.match(ALPHA_RE)?.length ?? 0;
  if (cjkMatches === 0) return "en";
  if (alphaMatches === 0) return "zh";
  return cjkMatches * 2 >= alphaMatches ? "zh" : "en";
}

/**
 * Splits long text into chunks under `maxChars` on paragraph/sentence boundaries
 * so free HTTP APIs (such as MyMemory's ~500-byte query limit) never truncate abstracts.
 */
export function chunkTextForTranslation(
  text: string,
  maxChars: number = 420
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const paragraphs = trimmed.split(/\n{2,}/);
  const chunks: string[] = [];

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;
    if (p.length <= maxChars) {
      chunks.push(p);
      continue;
    }

    // Split on sentence punctuation (English & Chinese)
    const sentences = p.match(/[^.!?;。！？；]+[.!?;。！？；]*\s*/g) ?? [p];
    let current = "";
    for (const sentence of sentences) {
      if ((current + sentence).length <= maxChars) {
        current += sentence;
      } else {
        if (current.trim()) chunks.push(current.trim());
        if (sentence.length <= maxChars) {
          current = sentence;
        } else {
          // Hard split very long single sentences
          let rest = sentence;
          while (rest.length > maxChars) {
            chunks.push(rest.slice(0, maxChars).trim());
            rest = rest.slice(maxChars);
          }
          current = rest;
        }
      }
    }
    if (current.trim()) chunks.push(current.trim());
  }

  return chunks;
}

async function translateViaDeepL(
  text: string,
  sourceLang: ShortLang,
  targetLang: ShortLang,
  apiKey: string
): Promise<string> {
  const host = apiKey.endsWith(":fx")
    ? "https://api-free.deepl.com"
    : "https://api.deepl.com";

  const body = new URLSearchParams();
  body.set("text", text);
  body.set("source_lang", sourceLang === "zh" ? "ZH" : "EN");
  body.set("target_lang", targetLang === "zh" ? "ZH-HANS" : "EN-US");

  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${apiKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`DeepL error (${res.status}): ${errText.slice(0, 160)}`);
  }

  const data = (await res.json()) as {
    translations?: Array<{ text?: string }>;
  };
  return data.translations?.[0]?.text ?? text;
}

async function translateChunkViaMyMemory(
  chunk: string,
  sourceLang: ShortLang,
  targetLang: ShortLang
): Promise<string> {
  const pair = `${sourceLang === "zh" ? "zh-CN" : "en"}|${
    targetLang === "zh" ? "zh-CN" : "en"
  }`;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    chunk
  )}&langpair=${encodeURIComponent(pair)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`MyMemory HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    responseStatus?: number;
    responseData?: { translatedText?: string };
  };

  const translated = data.responseData?.translatedText;
  if (!translated || (data.responseStatus && data.responseStatus >= 400)) {
    throw new Error("MyMemory translation rejected or quota reached.");
  }

  return translated;
}

/**
 * Pure `fetch()` EN ↔ 中文 translator compatible with both Cloudflare Workers
 * and Docker Node. Uses DeepL if `DEEPL_API_KEY` is configured, else free MyMemory API.
 */
export async function translateText(
  text: string,
  targetLang: ShortLang,
  sourceHint: ShortLang | "auto" = "auto"
): Promise<TranslateResult> {
  const clean = text.trim();
  const sourceLang: ShortLang =
    sourceHint === "auto" ? detectLikelyLanguage(clean) : sourceHint;

  if (!clean || sourceLang === targetLang) {
    return {
      translatedText: clean,
      sourceLang,
      targetLang,
      provider: process.env.DEEPL_API_KEY ? "deepl" : "mymemory",
    };
  }

  const deeplKey = process.env.DEEPL_API_KEY;
  if (deeplKey) {
    const translatedText = await translateViaDeepL(
      clean,
      sourceLang,
      targetLang,
      deeplKey
    );
    return {
      translatedText,
      sourceLang,
      targetLang,
      provider: "deepl",
    };
  }

  const chunks = chunkTextForTranslation(clean, 420);
  const translatedChunks: string[] = [];
  for (const chunk of chunks) {
    const out = await translateChunkViaMyMemory(chunk, sourceLang, targetLang);
    translatedChunks.push(out);
  }

  return {
    translatedText: translatedChunks.join("\n\n"),
    sourceLang,
    targetLang,
    provider: "mymemory",
  };
}
