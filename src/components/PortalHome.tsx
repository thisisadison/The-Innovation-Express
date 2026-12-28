"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Lock,
  MailCheck,
  ShieldCheck,
  Sparkles,
  Telescope,
} from "lucide-react";
import { JOURNALS } from "@/lib/journals";
import { useI18n } from "@/components/I18nProvider";
import type { AuthUser } from "@/components/AppShell";

export function PortalHome({ user }: { user: AuthUser }) {
  const { t } = useI18n();
  const featured = JOURNALS.filter((j) => j.featured);
  const others = JOURNALS.filter((j) => !j.featured);

  const canSubmit =
    user.role === "EDITOR" ||
    user.role === "ADMIN" ||
    user.domainStatus === "APPROVED";
  const isStaff = user.role === "EDITOR" || user.role === "ADMIN";

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-navy-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-200 mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              {t("heroBadge")}
            </div>
            <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl leading-tight">
              {t("heroTitleBefore")}{" "}
              <span className="text-blue-300">{t("heroTitleAccent")}</span>{" "}
              {t("heroTitleAfter")}
            </h1>
            <p className="mt-5 text-lg text-slate-300 leading-relaxed max-w-2xl">
              {t("heroDesc")}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={canSubmit ? "/submit" : "/dashboard"}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                {canSubmit ? t("heroCtaSubmit") : t("heroCtaDashboard")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {isStaff && (
                <Link
                  href="/editor"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
                >
                  {t("heroCtaEditor")}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Verification Flow */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-navy-900">
            {t("howItWorksTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t("howItWorksSub")}</p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 mb-4">
              <MailCheck className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">{t("step1Title")}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {t("step1Desc")}
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 mb-4">
              <Telescope className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">{t("step2Title")}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {t("step2Desc")}
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 mb-4">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">{t("step3Title")}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {t("step3Desc")}
            </p>
          </div>
        </div>
      </section>

      {/* 3-Tier Domain Trust Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <div className="card p-6 sm:p-8 bg-white">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-navy-900">
                {t("domainModelTitle")}
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    {t("tierGreenLabel")}
                  </span>
                  <p className="mt-1.5 text-slate-700">{t("tierGreenDesc")}</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-amber-800">
                    {t("tierAmberLabel")}
                  </span>
                  <p className="mt-1.5 text-slate-700">{t("tierAmberDesc")}</p>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-rose-700">
                    {t("tierRedLabel")}
                  </span>
                  <p className="mt-1.5 text-slate-700">{t("tierRedDesc")}</p>
                </div>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                {t("privacyNote")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Journals */}
      <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <h2 className="text-2xl font-bold text-navy-900 mb-6">
          {t("journalsTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 mb-6">
          {featured.map((j) => (
            <div
              key={j.slug}
              className="rounded-xl border border-blue-200 bg-blue-50/40 p-5"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                {t("featuredBadge")}
              </span>
              <h3 className="mt-1 font-serif text-lg font-bold text-navy-900">
                {j.name}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{j.focus}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {others.map((j) => (
            <span
              key={j.slug}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              {j.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
