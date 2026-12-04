"use client";

import { useActionState } from "react";
import { deleteMotion, type ActionState } from "./actions";

type Motion = {
  id: string;
  prompt: string;
  created_at: string;
};

const initialState: ActionState = { status: "idle", message: "" };

export function MotionList({ motions }: { motions: Motion[] }) {
  if (motions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
        <p className="text-sm font-medium text-white/70">Belum ada prompt tersimpan.</p>
        <p className="mt-2 text-sm text-white/40">
          Prompt yang Anda simpan akan muncul di sini.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {motions.map((motion) => (
        <MotionItem key={motion.id} motion={motion} />
      ))}
    </ul>
  );
}

function MotionItem({ motion }: { motion: Motion }) {
  const [state, formAction, isPending] = useActionState(deleteMotion, initialState);

  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-6 text-white/80">
          {motion.prompt}
        </p>
        <form action={formAction}>
          <input type="hidden" name="id" value={motion.id} />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/50 transition hover:border-rose-400/30 hover:text-rose-300 disabled:opacity-50"
          >
            {isPending ? "Menghapus..." : "Hapus"}
          </button>
        </form>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <time dateTime={motion.created_at} className="text-xs text-white/35">
          {motion.created_at.slice(0, 10)}
        </time>
        {state.message && (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={`text-xs ${
              state.status === "error" ? "text-rose-300" : "text-emerald-300"
            }`}
          >
            {state.message}
          </p>
        )}
      </div>
    </li>
  );
}
