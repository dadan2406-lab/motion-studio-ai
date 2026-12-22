"use client";

import { useState, type FormEvent } from "react";

type SyncFeedback = {
  status: "loading" | "success" | "pending" | "error";
  message: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function MidtransSyncForm() {
  const [orderId, setOrderId] = useState("");
  const [feedback, setFeedback] = useState<SyncFeedback | null>(null);

  async function verifyPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback({
      status: "loading",
      message: "Mengambil status transaksi dari Midtrans...",
    });

    try {
      const response = await fetch("/api/admin/midtrans/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId.trim() }),
      });

      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("Server mengembalikan respons yang tidak valid.");
      }

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Verifikasi pembayaran gagal.";
        const isPending =
          response.status === 409 &&
          isRecord(result) &&
          result.outcome === "pending";

        setFeedback({
          status: isPending ? "pending" : "error",
          message,
        });
        return;
      }

      if (
        !isRecord(result) ||
        result.synced !== true ||
        (result.status !== "settlement" && result.status !== "capture")
      ) {
        throw new Error("Server tidak mengembalikan hasil verifikasi yang valid.");
      }

      setFeedback({
        status: "success",
        message: `Pembayaran terverifikasi (${result.status}); status langganan telah diperbarui.`,
      });
    } catch (error) {
      setFeedback({
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat memverifikasi pembayaran.",
      });
    }
  }

  const isLoading = feedback?.status === "loading";

  return (
    <form onSubmit={verifyPayment} className="mt-8">
      <label
        htmlFor="order-id"
        className="mb-2 block text-sm font-medium text-white/80"
      >
        Order ID
      </label>
      <input
        id="order-id"
        name="order_id"
        type="text"
        required
        maxLength={128}
        pattern="[A-Za-z0-9_.-]{1,128}"
        value={orderId}
        onChange={(event) => setOrderId(event.target.value)}
        placeholder="PRO-..."
        autoComplete="off"
        disabled={isLoading}
        className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/60 disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={isLoading || !orderId.trim()}
        className="mt-4 w-full rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "Memverifikasi..." : "Verifikasi Pembayaran"}
      </button>

      {feedback && (
        <p
          role={feedback.status === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
            feedback.status === "success"
              ? "border-emerald-400/20 bg-emerald-400/5 text-emerald-300"
              : feedback.status === "pending"
                ? "border-amber-400/20 bg-amber-400/5 text-amber-200"
                : feedback.status === "error"
                  ? "border-red-400/20 bg-red-400/5 text-red-300"
                  : "border-violet-400/20 bg-violet-400/5 text-violet-200"
          }`}
        >
          {feedback.message}
        </p>
      )}
    </form>
  );
}
