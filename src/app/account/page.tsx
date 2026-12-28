"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  ShieldCheck,
  User,
} from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import {
  getLocalizedDomainStatus,
  getLocalizedRoleLabel,
} from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/utils";

interface AccountUser {
  id: string;
  email: string;
  fullName: string;
  role: "AUTHOR" | "EDITOR" | "ADMIN";
  institutionName: string | null;
  verifiedDomain: string;
  domainStatus: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
  orcid: string | null;
  createdAt: string;
}

interface SessionItem {
  id: string;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export default function AccountPage() {
  const router = useRouter();
  const { lang, setLang, t } = useI18n();

  const [user, setUser] = useState<AccountUser | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [institutionName, setInstitutionName] = useState("");
  const [orcid, setOrcid] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionMsg, setSessionMsg] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.status === 401) {
        router.push("/login");
        return;
      }
      const meData = await meRes.json();
      const sRes = await fetch("/api/account/sessions", { cache: "no-store" });
      const sData = await sRes.json();
      const u = meData.user as AccountUser;
      setUser(u);
      setFullName(u.fullName || "");
      setInstitutionName(u.institutionName || "");
      setOrcid(u.orcid || "");
      if (sRes.ok) setSessions(sData.sessions || []);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          institutionName,
          orcid,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "Unable to update profile.");
        return;
      }
      setUser(data.user);
      setProfileMsg(t("accountProfileSaved"));
    } catch {
      setProfileErr(t("networkError"));
    } finally {
      setProfileBusy(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (newPassword !== confirmPassword) {
      setPwErr(t("accountPasswordMismatch"));
      return;
    }
    setPwBusy(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwErr(data.error || "Unable to change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg(t("accountPasswordSaved"));
      await loadAccount();
    } catch {
      setPwErr(t("networkError"));
    } finally {
      setPwBusy(false);
    }
  }

  async function handleSignOutOthers() {
    setSessionBusy(true);
    setSessionMsg(null);
    try {
      const res = await fetch("/api/account/sessions", { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        setSessionMsg(`${t("accountRevokedMsg")} (${data.revokedCount ?? 0})`);
        await loadAccount();
      }
    } finally {
      setSessionBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t("accountLoading")}
      </div>
    );
  }

  if (!user) return null;

  const otherSessionCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-navy-900">
          {t("accountTitle")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t("accountSub")}</p>
      </div>

      {/* 1. Account Overview */}
      <section className="card p-6 space-y-4">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          {t("accountOverviewTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            <p className="text-xs text-slate-500">{t("accountEmail")}</p>
            <p className="font-medium text-navy-900 break-all">{user.email}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("accountRole")}</p>
            <span className="mt-0.5 inline-flex rounded-md bg-navy-900 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
              {getLocalizedRoleLabel(user.role, lang)}
            </span>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("accountDomain")}</p>
            <p className="font-mono font-medium text-navy-900">
              {user.verifiedDomain}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("accountDomainStatus")}</p>
            <p
              className={`font-semibold ${
                user.domainStatus === "APPROVED"
                  ? "text-emerald-700"
                  : user.domainStatus === "PENDING_REVIEW"
                    ? "text-amber-700"
                    : "text-rose-700"
              }`}
            >
              {getLocalizedDomainStatus(user.domainStatus, lang)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{t("accountMemberSince")}</p>
            <p className="text-slate-700">{formatDateTime(user.createdAt)}</p>
          </div>
        </div>
      </section>

      {/* 2. Language Preference */}
      <section className="card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-blue-600" />
          <h2 className="font-semibold text-navy-900">{t("accountLangTitle")}</h2>
        </div>
        <p className="text-xs text-slate-500">{t("accountLangSub")}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
              lang === "en"
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t("accountLangEn")}
          </button>
          <button
            type="button"
            onClick={() => setLang("zh")}
            className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
              lang === "zh"
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t("accountLangZh")}
          </button>
        </div>
      </section>

      {/* 3. Profile Details */}
      <section className="card p-6 space-y-4">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900">
          <User className="h-5 w-5 text-navy-900" />
          {t("accountProfileTitle")}
        </h2>
        {profileErr && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            {profileErr}
          </div>
        )}
        {profileMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {profileMsg}
          </div>
        )}
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t("accountFullName")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                className="input-field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t("accountInstitution")}
              </label>
              <input
                type="text"
                maxLength={180}
                className="input-field"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
              />
            </div>
          </div>
          <div className="max-w-xs">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t("accountOrcid")}{" "}
              <span className="font-normal text-slate-400">({t("optional")})</span>
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="0000-0000-0000-0000"
              value={orcid}
              onChange={(e) => setOrcid(e.target.value)}
            />
          </div>
          <button type="submit" disabled={profileBusy} className="btn-primary">
            {profileBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("saving")}
              </>
            ) : (
              t("accountSaveProfile")
            )}
          </button>
        </form>
      </section>

      {/* 4. Change Password */}
      <section className="card p-6 space-y-4">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900">
          <KeyRound className="h-5 w-5 text-navy-900" />
          {t("accountPasswordTitle")}
        </h2>
        {pwErr && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            {pwErr}
          </div>
        )}
        {pwMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {pwMsg}
          </div>
        )}
        <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t("accountCurrentPassword")}
            </label>
            <input
              type="password"
              required
              className="input-field"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t("accountNewPassword")}
            </label>
            <input
              type="password"
              required
              minLength={10}
              className="input-field"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t("accountConfirmPassword")}
            </label>
            <input
              type="password"
              required
              minLength={10}
              className="input-field"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={pwBusy} className="btn-primary">
            {pwBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("saving")}
              </>
            ) : (
              t("accountChangePasswordBtn")
            )}
          </button>
        </form>
      </section>

      {/* 5. Active Sessions */}
      <section className="card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold text-navy-900">
              <Laptop className="h-5 w-5 text-navy-900" />
              {t("accountSessionsTitle")} ({sessions.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">{t("accountSessionsSub")}</p>
          </div>
          {otherSessionCount > 0 && (
            <button
              type="button"
              disabled={sessionBusy}
              onClick={handleSignOutOthers}
              className="btn-secondary shrink-0 text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t("accountSignOutOthers")}
            </button>
          )}
        </div>

        {sessionMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
            {sessionMsg}
          </div>
        )}

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium text-navy-900">
                    {s.userAgent || t("accountUnknownDevice")}
                  </span>
                  {s.isCurrent && (
                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {t("accountCurrentDevice")}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-slate-500">
                  {t("accountSignedInAt")} {formatDateTime(s.createdAt)} ·{" "}
                  {t("accountExpiresAt")} {formatDateTime(s.expiresAt)}
                </p>
              </div>
            </div>
          ))}
        </div>
        {otherSessionCount === 0 && (
          <p className="text-xs text-slate-500">{t("accountNoOtherSessions")}</p>
        )}
      </section>
    </div>
  );
}
