"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { useAuth } from "@/components/AppShell";

export function LoginForm() {
  const router = useRouter();
  const { t } = useI18n();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }
      await refreshUser();
      router.push("/");
      router.refresh();
    } catch {
      setError(t("networkError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-navy-900">
          {t("loginTitle")}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t("loginSub")}</p>
      </div>

      <div className="card p-6 sm:p-8">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {t("loginEmailLabel")}
            </label>
            <input
              id="email"
              type="email"
              required
              autoFocus
              className="input-field"
              placeholder="you@institution.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="password"
                className="text-sm font-medium text-slate-700"
              >
                {t("loginPasswordLabel")}
              </label>
              <Link
                href="/reset-password"
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                {t("loginForgot")}
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("loginSubmitting")}
              </>
            ) : (
              t("loginSubmit")
            )}
          </button>
        </form>

        <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-center">
          <p className="text-xs text-slate-500">{t("loginNewAuthor")}</p>
          <Link href="/register" className="btn-secondary w-full">
            {t("loginRegisterBtn")}
          </Link>
        </div>
      </div>
    </div>
  );
}
