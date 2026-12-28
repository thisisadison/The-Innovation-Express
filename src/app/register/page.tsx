"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { TurnstileWidget } from "@/components/TurnstileWidget";

interface DomainCheckResult {
  tier: "ALLOW" | "PENDING_REVIEW" | "BLOCK";
  domain: string;
  matchedRule: string | null;
  institutionName: string | null;
  reason: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "verify">("email");
  const [email, setEmail] = useState("");
  const [domainCheck, setDomainCheck] = useState<DomainCheckResult | null>(null);
  const [checkingDomain, setCheckingDomain] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [institutionClaimed, setInstitutionClaimed] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [orcid, setOrcid] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  async function checkDomainLive(value: string) {
    if (!value.includes("@") || !value.split("@")[1]?.includes(".")) {
      setDomainCheck(null);
      return;
    }
    setCheckingDomain(true);
    try {
      const res = await fetch(
        `/api/domains/check?email=${encodeURIComponent(value)}`
      );
      if (res.ok) {
        const data = (await res.json()) as DomainCheckResult;
        setDomainCheck(data);
        if (data.institutionName && !institutionClaimed) {
          setInstitutionClaimed(data.institutionName);
        }
      } else {
        setDomainCheck(null);
      }
    } catch {
      setDomainCheck(null);
    } finally {
      setCheckingDomain(false);
    }
  }

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.classification) setDomainCheck(data.classification);
        setError(data.error || "Unable to send verification code.");
        return;
      }
      if (data.classification) setDomainCheck(data.classification);
      setInfo(
        data.message ||
          "A 6-digit verification code has been sent to your email."
      );
      setStep("verify");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteRegistration(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otpCode,
          fullName,
          password,
          institutionClaimed:
            domainCheck?.tier === "PENDING_REVIEW"
              ? institutionClaimed
              : undefined,
          evidenceUrl:
            domainCheck?.tier === "PENDING_REVIEW" ? evidenceUrl : undefined,
          orcid: orcid || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </Link>
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
          <MailCheck className="h-5 w-5" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-navy-900">
          Institutional Author Registration
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Verify your university, observatory, or research institute email for
          Fast-Track access.
        </p>
      </div>

      {/* Stepper */}
      <div className="mb-6 flex items-center justify-center gap-3 text-xs font-medium">
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${
            step === "email"
              ? "bg-navy-900 text-white"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          1. Institutional Email
        </span>
        <span className="h-px w-8 bg-slate-300" />
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${
            step === "verify"
              ? "bg-navy-900 text-white"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          2. OTP &amp; Account
        </span>
      </div>

      <div className="card p-6 sm:p-8">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {info}
          </div>
        )}

        {step === "email" ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Institutional Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoFocus
                className="input-field"
                placeholder="you@nao.cas.cn or you@ox.ac.uk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={(e) => checkDomainLive(e.target.value)}
              />
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => checkDomainLive(email)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  {checkingDomain ? "Checking domain..." : "Check domain eligibility"}
                </button>
              </div>
            </div>

            {domainCheck && (
              <div
                className={`rounded-lg border p-3.5 text-sm ${
                  domainCheck.tier === "ALLOW"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : domainCheck.tier === "PENDING_REVIEW"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {domainCheck.tier === "ALLOW" && (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  {domainCheck.tier === "PENDING_REVIEW" && (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  {domainCheck.tier === "BLOCK" && (
                    <Ban className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {domainCheck.tier === "ALLOW" &&
                        "Verified Institutional Domain"}
                      {domainCheck.tier === "PENDING_REVIEW" &&
                        "Domain Requires Quick Editorial Review"}
                      {domainCheck.tier === "BLOCK" &&
                        "Personal / Disposable Email Not Eligible"}
                    </p>
                    <p className="mt-0.5 text-xs opacity-90">
                      {domainCheck.reason}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <TurnstileWidget onToken={setTurnstileToken} />

            <button
              type="submit"
              disabled={loading || domainCheck?.tier === "BLOCK"}
              className="btn-primary w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending verification code...
                </>
              ) : (
                <>
                  Send 6-Digit Verification Code
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCompleteRegistration} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {email}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(null);
                }}
                className="text-blue-600 hover:underline"
              >
                Change
              </button>
            </div>

            <div>
              <label
                htmlFor="otpCode"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                6-Digit Verification Code
              </label>
              <input
                id="otpCode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                className="input-field font-mono text-center text-lg tracking-[0.3em]"
                placeholder="000000"
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
              />
              <p className="mt-1 text-xs text-slate-500">
                In local console mode, check the server terminal output (or Mailpit at{" "}
                <code>localhost:8025</code>).
              </p>
            </div>

            <div>
              <label
                htmlFor="fullName"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Full Name
              </label>
              <input
                id="fullName"
                type="text"
                required
                className="input-field"
                placeholder="Dr. Wei Zhang"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password (min 10 characters)
              </label>
              <input
                id="password"
                type="password"
                minLength={10}
                required
                className="input-field"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {domainCheck?.tier === "PENDING_REVIEW" && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
                <p className="text-xs font-semibold text-amber-900">
                  Institution Approval Request (Amber Domain)
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Institution / Lab Name
                  </label>
                  <input
                    type="text"
                    required
                    className="input-field"
                    placeholder="e.g., Pacific Astrophysics Research Center"
                    value={institutionClaimed}
                    onChange={(e) => setInstitutionClaimed(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Official Website URL (optional)
                  </label>
                  <input
                    type="url"
                    className="input-field"
                    placeholder="https://..."
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="orcid"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                ORCID iD <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="orcid"
                type="text"
                className="input-field"
                placeholder="0000-0000-0000-0000"
                value={orcid}
                onChange={(e) => setOrcid(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="btn-primary w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying &amp; creating account...
                </>
              ) : (
                "Verify Email & Create Account"
              )}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-slate-500">
          Already verified?{" "}
          <Link href="/login" className="font-medium text-blue-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
