"use client";

import { useActionState } from "react";
import { createMotion, type ActionState } from "./actions";

const initialState: ActionState = { status: "idle", message: "" };

export function MotionForm() {
  const [state, formAction, isPending] = useActionState(createMotion, initialState);

  return (
    <form action={formAction} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
      <label htmlFor="prompt" className="text-sm font-medium text-white/80">
        Prompt motion
      </label>
      <textarea
        id="prompt"
        name="prompt"
        required
        maxLength={2000}
        placeholder="Contoh: Kamera bergerak perlahan melewati lanskap futuristik..."
        className="mt-3 min-h-32 w-full resize-y rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-white/30 focus:border-violet-400/60"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "Simpan prompt"}
        </button>
      </div>
      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`mt-4 text-sm ${
            state.status === "error" ? "text-rose-300" : "text-emerald-300"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
