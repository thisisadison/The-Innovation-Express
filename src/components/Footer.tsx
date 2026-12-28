"use client";

import { useI18n } from "@/components/I18nProvider";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-slate-200 bg-white py-6 mt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <p>
          {t("footerLeft")}{" "}
          <span className="font-medium text-slate-700">The Innovation</span>{" "}
          {t("footerFamily")}
        </p>
        <p>{t("footerRight")}</p>
      </div>
    </footer>
  );
}
