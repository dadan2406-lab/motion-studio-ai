"use client";

import { useState } from "react";

export default function Home() {
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function pasteFromClipboard() {
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error("Clipboard tidak didukung oleh browser ini.");
      }

      const text = await navigator.clipboard.readText();

      if (!text.trim()) {
        setStatus("error");
        setMessage("Clipboard kosong. Salin sesuatu terlebih dahulu.");
        return;
      }

      setContent(text);
      setStatus("success");
      setMessage("Konten berhasil ditempel.");
    } catch {
      setStatus("error");
      setMessage(
        "Izin clipboard ditolak. Klik paste lagi dan izinkan akses, atau tempel teks langsung ke kolom.",
      );
    }
  }

  return (
    <main className="relative min-h-full overflow-hidden bg-[#080808] text-white">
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
        <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/50">
          Beta
        </span>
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
          Tempel link atau prompt dari clipboard untuk mulai membuat video.
        </p>

        <div className="mt-10 w-full rounded-2xl border border-white/10 bg-white/[0.035] p-2 shadow-2xl shadow-violet-950/20 backdrop-blur">
          <div className="flex min-h-14 items-center gap-2">
            <textarea
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setStatus("idle");
                setMessage("");
              }}
              placeholder="Tempel link atau tulis prompt motion..."
              className="min-h-14 flex-1 resize-none bg-transparent px-4 py-4 text-left text-sm text-white outline-none placeholder:text-white/30"
              aria-label="Prompt atau link"
            />
            <button
              type="button"
              onClick={pasteFromClipboard}
              className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-violet-500 px-5 text-sm font-semibold text-white transition hover:bg-violet-400 active:scale-[0.98]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <rect x="8" y="8" width="11" height="11" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </svg>
              Paste
            </button>
          </div>
        </div>

        {message && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
              status === "success"
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                : "border-rose-400/20 bg-rose-400/10 text-rose-300"
            }`}
          >
            {message}
          </div>
        )}

        {content && (
          <button
            type="button"
            className="mt-5 rounded-xl border border-white/10 bg-white/[0.06] px-6 py-3 text-sm font-semibold transition hover:border-violet-400/40 hover:bg-violet-500/10"
            onClick={() => setMessage("Prompt siap digunakan untuk membuat motion.")}
          >
            Buat Motion
          </button>
        )}
      </section>
    </main>
  );
}