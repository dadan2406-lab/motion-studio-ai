"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function LoginForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const callbackError = searchParams.has("error") && !hasSubmitted;

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setIsSending(true);
    setMessage("");
    setError(false);

    try {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo:
            "https://motion-studio-33pkjcl9w-dadan5.vercel.app/auth/callback",
        },
      });

      if (signInError) {
        throw signInError;
      }

      setMessage("Tautan login sudah dikirim. Periksa kotak masuk email Anda.");
    } catch (signInError) {
      setError(true);
      setMessage(
        signInError instanceof Error
          ? signInError.message
          : "Tautan login gagal dikirim. Coba lagi.",
      );
    } finally {
      setIsSending(false);
    }
  }

  const displayedMessage =
    message ||
    (callbackError
      ? "Tautan login tidak valid atau sudah kedaluwarsa. Minta tautan baru."
      : "");
  const displayedError = error || callbackError;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080808] px-6 py-12 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.035] p-8 shadow-2xl shadow-violet-950/20 sm:p-10">
        <Link href="/" className="text-sm text-white/50 transition hover:text-white">
          ← Kembali ke beranda
        </Link>
        <div className="mt-8 inline-flex rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
          Motion Studio AI
        </div>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Masuk ke akun</h1>
        <p className="mt-3 text-sm leading-6 text-white/50">
          Kami akan mengirim tautan aman ke email Anda. Tidak perlu kata sandi.
        </p>

        <form onSubmit={login} className="mt-8 space-y-4">
          <label htmlFor="email" className="block text-sm font-medium text-white/80">
            Alamat email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@email.com"
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-violet-400/60"
          />
          <button
            type="submit"
            disabled={isSending}
            className="w-full rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSending ? "Mengirim tautan..." : "Kirim tautan login"}
          </button>
        </form>

        {displayedMessage && (
          <p
            role={displayedError ? "alert" : "status"}
            className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
              displayedError
                ? "border-rose-400/20 bg-rose-400/10 text-rose-200"
                : "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
            }`}
          >
            {displayedMessage}
          </p>
        )}
      </section>
    </main>
  );
}
