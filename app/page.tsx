"use client";

import { useState } from "react";

type StoryboardScene = {
  title: string;
  description: string;
};

export default function Home() {
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<
    "idle" | "generating" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const [storyboard, setStoryboard] = useState<StoryboardScene[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  async function handleGenerate() {
    const prompt = content.trim();
    if (!prompt) {
      setStoryboard([]);
      setStatus("error");
      setMessage("Tulis prompt dulu sebelum membuat motion.");
      return;
    }

    setIsGenerating(true);
    setStoryboard([]);
    setStatus("generating");
    setMessage("Generating...");

    await new Promise((resolve) => setTimeout(resolve, 800));

    setStoryboard([
      {
        title: "Scene 1",
        description: `Opening shot memperkenalkan suasana dan elemen utama dari ide: ${prompt}`,
      },
      {
        title: "Scene 2",
        description: `Kamera mengikuti aksi utama dari prompt "${prompt}" dengan gerakan yang dinamis.`,
      },
      {
        title: "Scene 3",
        description:
          "Adegan ditutup dengan komposisi hero yang kuat, lalu kamera menjauh perlahan untuk akhir sinematik.",
      },
    ]);
    setStatus("success");
    setMessage("Storyboard simulasi berhasil dibuat.");
    setIsGenerating(false);
  }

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
      setStoryboard([]);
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
          Ubah ide kreatif kamu menjadi storyboard motion dalam hitungan detik.
        </p>

        <div className="mt-10 w-full rounded-2xl border border-white/10 bg-white/[0.035] p-3 shadow-2xl shadow-violet-950/20 backdrop-blur sm:p-4">
          <label htmlFor="motion-prompt" className="sr-only">
            Prompt motion
          </label>
          <div className="flex flex-col gap-3">
            <textarea
              id="motion-prompt"
              value={content}
              disabled={isGenerating}
              onChange={(event) => {
                setContent(event.target.value);
                setStoryboard([]);
                setStatus("idle");
                setMessage("");
              }}
              placeholder="Ceritakan motion yang ingin kamu buat..."
              className="min-h-36 w-full resize-y rounded-xl border border-white/10 bg-black/30 px-4 py-4 text-left text-sm leading-6 text-white outline-none transition placeholder:text-white/30 focus:border-violet-400/50"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={pasteFromClipboard}
                disabled={isGenerating}
                className="flex h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-medium text-white/70 transition hover:border-white/25 hover:text-white disabled:cursor-wait disabled:opacity-50"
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
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="flex h-11 items-center gap-2 rounded-xl bg-violet-500 px-5 text-sm font-semibold text-white transition hover:bg-violet-400 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
                  <path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z" />
                </svg>
                {isGenerating ? "Generating..." : "Generate"}
              </button>
            </div>
          </div>
        </div>

        {message && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
              status === "success"
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                : status === "generating"
                  ? "border-violet-400/20 bg-violet-400/10 text-violet-200"
                  : "border-rose-400/20 bg-rose-400/10 text-rose-300"
            }`}
          >
            {message}
          </div>
        )}

        {storyboard.length > 0 && (
          <section className="mt-12 w-full text-left" aria-label="Hasil storyboard">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
                  Hasil Generasi
                </p>
                <h2 className="mt-2 text-2xl font-semibold">Storyboard kamu</h2>
              </div>
              <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/50">
                Simulasi · 3 scenes
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {storyboard.map((scene, index) => (
                <article
                  key={scene.title}
                  className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] p-5"
                >
                  <span className="absolute right-4 top-3 text-5xl font-semibold text-white/[0.04]">
                    0{index + 1}
                  </span>
                  <p className="text-xs font-medium uppercase tracking-wide text-violet-300">
                    {scene.title}
                  </p>
                  <p className="mt-4 text-sm leading-6 text-white/70">
                    {scene.description}
                  </p>
                </article>
              ))}
            </div>
            <p className="mt-4 text-center text-xs text-white/35">
              Hasil ini adalah simulasi storyboard. Integrasi AI belum diaktifkan.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}