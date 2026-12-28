"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Home,
  LogOut,
  Menu,
  Shield,
  UserCog,
  X,
} from "lucide-react";
import { LanguageToggle, useI18n } from "@/components/I18nProvider";
import { Footer } from "@/components/Footer";
import { getLocalizedRoleLabel } from "@/lib/i18n/translations";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: "AUTHOR" | "EDITOR" | "ADMIN";
  institutionName: string | null;
  verifiedDomain: string;
  domainStatus: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
  orcid?: string | null;
  createdAt?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loaded: boolean;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loaded: false,
  refreshUser: async () => null,
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

const SIDEBAR_STORAGE_KEY = "ie_sidebar_collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, t } = useI18n();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setLoaded(true);
        return null;
      }
      const data = await res.json();
      const nextUser = (data.user ?? null) as AuthUser | null;
      setUser(nextUser);
      setLoaded(true);
      return nextUser;
    } catch {
      setUser(null);
      setLoaded(true);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [pathname, refreshUser]);

  useEffect(() => {
    function onAuthChanged() {
      refreshUser();
    }
    window.addEventListener("ie-auth-changed", onAuthChanged);
    return () => window.removeEventListener("ie-auth-changed", onAuthChanged);
  }, [refreshUser]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  }

  const navItems = user
    ? [
        {
          href: "/",
          label: t("navHome"),
          icon: Home,
          active: pathname === "/",
        },
        {
          href: "/dashboard",
          label: t("navMySubmissions"),
          icon: FileText,
          active:
            pathname.startsWith("/dashboard") ||
            pathname.startsWith("/submit") ||
            pathname.startsWith("/submissions"),
        },
        ...(user.role === "EDITOR" || user.role === "ADMIN"
          ? [
              {
                href: "/editor",
                label: t("navEditorTriage"),
                icon: ClipboardCheck,
                active: pathname.startsWith("/editor"),
              },
            ]
          : []),
        ...(user.role === "ADMIN"
          ? [
              {
                href: "/admin",
                label: t("navAdminConsole"),
                icon: Shield,
                active: pathname.startsWith("/admin"),
              },
            ]
          : []),
        {
          href: "/account",
          label: t("navMyAccount"),
          icon: UserCog,
          active: pathname.startsWith("/account"),
        },
      ]
    : [];

  // Logged-out shell: minimal top header with logo + language toggle, no sidebar
  if (!user) {
    return (
      <AuthContext.Provider value={{ user, loaded, refreshUser }}>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                  <img
                    src="/assets/logo-mark.png"
                    alt="The Innovation Express"
                    className="block h-8 w-auto"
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
              <LanguageToggle />
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </AuthContext.Provider>
    );
  }

  // Logged-in shell: retractable left sidebar + slim top utility bar
  return (
    <AuthContext.Provider value={{ user, loaded, refreshUser }}>
      <div className="min-h-screen flex bg-slate-50 text-slate-900">
        {/* Mobile backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Retractable Left Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 ${
            mobileOpen ? "translate-x-0 w-60" : "-translate-x-full md:translate-x-0"
          } ${collapsed ? "md:w-16" : "md:w-60"}`}
        >
          {/* Sidebar Brand + Collapse Button */}
          <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3">
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2.5 overflow-hidden"
              title="The Innovation Express"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                <img
                  src="/assets/logo-mark.png"
                  alt="The Innovation Express"
                  className="block h-8 w-auto"
                />
              </div>
              {(!collapsed || mobileOpen) && (
                <div className="leading-tight min-w-0 truncate">
                  <span className="block text-sm font-bold tracking-tight text-navy-900 truncate">
                    {t("brandTitle")}
                  </span>
                  <span className="block text-[10px] font-semibold uppercase tracking-widest text-blue-600 truncate">
                    {t("brandSub")}
                  </span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
              aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
              className="hidden md:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-navy-900"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 space-y-1 p-2.5 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium transition ${
                    item.active
                      ? "bg-navy-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-navy-900"
                  } ${collapsed ? "md:justify-center md:px-0" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || mobileOpen) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom sidebar collapse toggle for convenience on desktop */}
          {collapsed && (
            <div className="hidden md:flex justify-center border-t border-slate-200 p-2">
              <button
                type="button"
                onClick={toggleCollapsed}
                title={t("expandSidebar")}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </aside>

        {/* Right column: Top utility bar + Page content + Footer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <LanguageToggle />
              <span className="hidden sm:inline-flex items-center rounded-md bg-navy-900 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
                {getLocalizedRoleLabel(user.role, lang)}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t("navSignOut")}
              </button>
            </div>
          </header>

          <main className="flex-1 min-w-0">{children}</main>
          <Footer />
        </div>
      </div>
    </AuthContext.Provider>
  );
}
