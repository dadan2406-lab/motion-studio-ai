import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080808] text-white">
      <div className="pointer-events-none absolute left-1/2 top-[-180px] h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[100px]" />

      <nav className="relative mx-auto flex h-20 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/5 p-2">
            <span className="rounded-sm bg-violet-400" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400" />
          </div>
          <span className="text-sm font-semibold tracking-wide">Motion Studio AI</span>
        </div>
        <Link
          href="/dashboard"
          className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/70 transition hover:border-violet-400/40 hover:text-white"
        >
          Dashboard
        </Link>
      </nav>

      <section className="relative mx-auto flex max-w-3xl flex-col items-center px-6 pb-16 pt-20 text-center">
        <div className="mb-6 rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300">
          AI Motion Generator
        </div>
        <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          Ubah ide menjadi
          <span className="block bg-gradient-to-r from-violet-300 via-fuchsia-300 to-violet-500 bg-clip-text text-transparent">
            motion yang menakjubkan
          </span>
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-white/50">
          Ubah ide kreatif kamu menjadi storyboard motion dalam hitungan detik.
        </p>

        <Link
          href="/dashboard"
          className="mt-10 rounded-xl bg-violet-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-400"
        >
          Buka Dashboard dan pilih project
        </Link>
        <p className="mt-4 text-sm text-white/40">
          Generate storyboard dari project yang dibuka agar hasilnya tersimpan.
        </p>
      </section>
    </main>
  );
}