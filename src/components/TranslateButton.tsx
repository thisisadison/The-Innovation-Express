"use client";

import { useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { detectLikelyLanguage } from "@/lib/i18n/translate-text";

interface TranslateButtonProps {
  text: string;
  onTranslated: (translated: string | null) => void;
  isTranslated: boolean;
  className?: string;
}

/**
 * Compact button that translates dynamic user content (title/abstract/pitch)
 * between English and Simplified Chinese via `/api/translate` (MyMemory/DeepL).
 */
export function TranslateButton({
  text,
  onTranslated,
  isTranslated,
  className = "",
}: TranslateButtonProps) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detected = detectLikelyLanguage(text);
  const targetLang: "en" | "zh" = detected === "zh" ? "en" : "zh";

  async function handleClick() {
    setError(null);
    if (isTranslated) {
      onTranslated(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, target: targetLang, source: detected }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("translationError"));
        return;
      }
      onTranslated(data.translatedText);
    } catch {
      setError(t("translationError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 ${className}`}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Languages className="h-3.5 w-3.5 text-blue-600" />
        )}
        {loading
          ? t("translating")
          : isTranslated
            ? t("showOriginal")
            : targetLang === "zh"
              ? t("translateToZh")
              : t("translateToEn")}
      </button>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </div>
  );
}
