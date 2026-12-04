"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  async function logout() {
    setIsPending(true);
    setError("");

    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw signOutError;
      }

      router.replace("/");
      router.refresh();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : "Gagal keluar dari akun. Coba lagi.",
      );
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={logout}
        disabled={isPending}
        className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white/70 transition hover:border-white/25 hover:text-white disabled:opacity-50"
      >
        {isPending ? "Keluar..." : "Keluar"}
      </button>
      {error && <p role="alert" className="max-w-56 text-right text-xs text-rose-300">{error}</p>}
    </div>
  );
}
