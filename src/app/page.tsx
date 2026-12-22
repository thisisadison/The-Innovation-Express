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

export default function HomePage() {
  const featured = JOURNALS.filter((j) => j.featured);
  const others = JOURNALS.filter((j) => !j.featured);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-navy-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-200 mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Fast-Track Express Submission &bull; Institutional Verification
            </div>
            <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl leading-tight">
              Accelerate breakthrough science to{" "}
              <span className="text-blue-300">The Innovation</span> editors.
            </h1>
            <p className="mt-5 text-lg text-slate-300 leading-relaxed max-w-2xl">
              Skip the manual pre-screening bottleneck. Researchers with a
              verified university, observatory, or national-lab email can pitch
              high-potential manuscripts directly to editors of{" "}
              <strong className="text-white">The Innovation Astronomy</strong>{" "}
              and sister journals.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                Register with Institutional Email
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                Author / Editor Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Verification Flow */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10">
          <h2 className="text-2xl font-bold text-navy-900">
            How Fast-Track Works
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Built to capture credible, high-impact work early while filtering out noise.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 mb-4">
              <MailCheck className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">
              1. Verify Institutional Email
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Enter your university, observatory, or research-institute email
              (e.g., <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">@nao.cas.cn</code>,{" "}
              <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">@ox.ac.uk</code>,{" "}
              <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">@mit.edu</code>) and confirm a 6-digit OTP code.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 mb-4">
              <Telescope className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">
              2. Submit Your Breakthrough Pitch
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Select your target journal, attach your private PDF or DOCX
              manuscript (up to 25 MB), and highlight why the result warrants
              accelerated attention.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 mb-4">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="font-semibold text-navy-900">
              3. Priority Editorial Triage
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Editors immediately see your verified institution badge and triage
              submissions directly to Fast-Track review, sister-journal transfer,
              or standard submission.
            </p>
          </div>
        </div>
      </section>

      {/* 3-Tier Domain Trust Banner */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="card p-6 sm:p-8 bg-white">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-navy-900">
                3-Tier Institutional Domain Verification
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Green &bull; Instant Access
                  </span>
                  <p className="mt-1.5 text-slate-700">
                    Pre-approved universities, academic TLDs (<code>.edu</code>,{" "}
                    <code>.edu.cn</code>, <code>.ac.uk</code>, <code>.ac.cn</code>),
                    observatories, and national labs.
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-amber-800">
                    Amber &bull; Quick Review
                  </span>
                  <p className="mt-1.5 text-slate-700">
                    Legitimate private R&amp;D labs or smaller institutes not yet
                    listed can request 1-click editorial domain approval.
                  </p>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
                  <span className="inline-block text-xs font-semibold uppercase tracking-wide text-rose-700">
                    Red &bull; Standard Track
                  </span>
                  <p className="mt-1.5 text-slate-700">
                    Personal webmail (<code>gmail.com</code>, <code>qq.com</code>,{" "}
                    <code>163.com</code>, etc.) and disposable addresses are
                    directed to the standard submission track.
                  </p>
                </div>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                Manuscripts are stored privately and served exclusively via authenticated, audited downloads.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Journals */}
      <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <h2 className="text-2xl font-bold text-navy-900 mb-6">
          Participating Journals
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 mb-6">
          {featured.map((j) => (
            <div
              key={j.slug}
              className="rounded-xl border border-blue-200 bg-blue-50/40 p-5"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                Featured Fast-Track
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
