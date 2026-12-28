"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { LanguageToggle, useI18n } from "@/components/I18nProvider";
import { getLocalizedRoleLabel } from "@/lib/i18n/translations";

interface NavUser {
  id: string;
  email: string;
  fullName: string;
  role: "AUTHOR" | "EDITOR" | "ADMIN";
  institutionName: string | null;
  verifiedDomain: string;
  domainStatus: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, t } = useI18n();
  const [user, setUser] = useState<NavUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data) => {
        if (active) {
          setUser(data.user ?? null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center">
              <img
                src="/assets/logo-mark.png"
                alt="The Innovation Express"
                className="block h-9 w-auto"
              />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-navy-900">
                {t("brandTitle")}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-blue-600">
                {t("brandSub")}
              </span>
            </div>
          </Link>

          {user && (
            <nav className="hidden md:flex items-center gap-1 text-sm">
              <Link
                href="/dashboard"
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  pathname.startsWith("/dashboard") || pathname.startsWith("/submit")
                    ? "bg-slate-100 text-navy-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                }`}
              >
                {t("navMySubmissions")}
              </Link>
              {(user.role === "EDITOR" || user.role === "ADMIN") && (
                <Link
                  href="/editor"
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    pathname.startsWith("/editor")
                      ? "bg-slate-100 text-navy-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                  }`}
                >
                  {t("navEditorTriage")}
                </Link>
              )}
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    pathname.startsWith("/admin")
                      ? "bg-slate-100 text-navy-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                  }`}
                >
                  {t("navAdminConsole")}
                </Link>
              )}
              <Link
                href="/account"
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  pathname.startsWith("/account")
                    ? "bg-slate-100 text-navy-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                }`}
              >
                {t("navMyAccount")}
              </Link>
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <LanguageToggle />
          {!loaded ? (
            <div className="h-8 w-20 animate-pulse rounded-md bg-slate-100" />
          ) : user ? (
            <>
              <span className="hidden sm:inline-flex items-center rounded-md bg-navy-900 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                {getLocalizedRoleLabel(user.role, lang)}
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t("navSignOut")}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
