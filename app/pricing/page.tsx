import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pricing | Motion Studio AI",
  description: "Pilih paket Motion Studio AI yang sesuai dengan kebutuhanmu.",
};

const plans = [
  {
    name: "Free",
    description: "Mulai membuat storyboard untuk ide-ide kreatifmu.",
    features: [
      "Maksimal 3 project",
      "Storyboard generator (template)",
      "Export JSON",
    ],
  },
  {
    name: "Pro",
    description: "Semua alat untuk workflow motion yang lebih lengkap.",
    features: [
      "Unlimited project",
      "AI Storyboard (OpenAI)",
      "Export PDF",
      "Export JSON",
      "Visual Prompt Generator",
    ],
    featured: true,
  },
];

export default function PricingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080808] px-6 pb-20 text-white">
      <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[440px] w-[440px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[110px]" />

      <nav className="relative mx-auto flex h-20 max-w-6xl items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid h-9 w-9 grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/5 p-2">
            <span className="rounded-sm bg-violet-400" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400" />
          </div>
          <span className="text-sm font-semibold tracking-wide">
            Motion Studio AI
          </span>
        </Link>
        <Link
          href="/dashboard"
          className="rounded-full border border-white/10 px-4 py-2 text-sm text-white/70 transition hover:border-violet-400/40 hover:text-white"
        >
          Dashboard
        </Link>
      </nav>

      <section className="relative mx-auto max-w-4xl pt-14 sm:pt-20">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300">
            Pricing
          </span>
          <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Paket untuk setiap{" "}
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-violet-500 bg-clip-text text-transparent">
              ide kreatif
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/50 sm:text-base">
            Mulai gratis, lalu pilih fitur yang mendukung proses kreatifmu.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={`relative flex flex-col rounded-2xl border p-7 sm:p-8 ${
                plan.featured
                  ? "border-violet-400/40 bg-gradient-to-b from-violet-500/[0.12] to-white/[0.035] shadow-[0_0_60px_-30px_rgba(167,139,250,0.35)]"
                  : "border-white/10 bg-white/[0.035]"
              }`}
            >
              {plan.featured && (
                <span className="absolute right-6 top-6 rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
                  Untuk kreator
                </span>
              )}
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="mt-2 min-h-12 max-w-xs text-sm leading-6 text-white/50">
                {plan.description}
              </p>

              <ul className="mt-7 flex-1 space-y-4 border-t border-white/10 pt-6">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-3 text-sm text-white/80"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="none"
                      className="mt-0.5 h-4 w-4 shrink-0 text-violet-300"
                    >
                      <path
                        d="m5 10 3.2 3.2L15.5 6"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.8"
                      />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              {plan.featured ? (
                <div className="mt-8">
                  <button
                    type="button"
                    disabled
                    title="Upgrade Pro belum tersedia"
                    className="w-full cursor-not-allowed rounded-xl border border-violet-300/20 bg-violet-500/20 px-5 py-3 text-sm font-semibold text-violet-100/60"
                  >
                    Upgrade ke Pro
                  </button>
                  <p className="mt-3 text-center text-xs text-white/35">
                    Upgrade belum tersedia.
                  </p>
                </div>
              ) : (
                <Link
                  href="/dashboard"
                  className="mt-8 block rounded-xl bg-violet-500 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-violet-400"
                >
                  Mulai Gratis
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
