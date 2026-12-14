"use client";

import { useState } from "react";

type TransactionResult = {
  snapToken: string;
  orderId: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTransactionResult(value: unknown): value is TransactionResult {
  return (
    isRecord(value) &&
    typeof value.snapToken === "string" &&
    value.snapToken.length > 0 &&
    typeof value.orderId === "string" &&
    value.orderId.length > 0
  );
}

export default function UpgradeProButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transaction, setTransaction] = useState<TransactionResult | null>(
    null,
  );

  async function createTransaction() {
    setIsLoading(true);
    setErrorMessage(null);
    setTransaction(null);

    try {
      const response = await fetch("/api/midtrans/create-transaction", {
        method: "POST",
      });

      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("Server mengembalikan response yang tidak valid.");
      }

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Gagal membuat transaksi.";
        throw new Error(message);
      }

      if (!isTransactionResult(result)) {
        throw new Error("Server tidak mengembalikan Snap token yang valid.");
      }

      setTransaction(result);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membuat transaksi.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={createTransaction}
        disabled={isLoading}
        className="w-full rounded-xl border border-violet-300/20 bg-violet-500/20 px-5 py-3 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "Membuat token..." : "Upgrade ke Pro"}
      </button>

      {errorMessage && (
        <p role="alert" className="mt-3 text-center text-xs text-red-300">
          {errorMessage}
        </p>
      )}

      {transaction && (
        <div
          role="status"
          className="mt-3 space-y-2 text-center text-xs text-emerald-300"
        >
          <p>Snap token berhasil dibuat untuk order {transaction.orderId}.</p>
          <code className="block break-all text-white/60">
            {transaction.snapToken}
          </code>
        </div>
      )}
    </div>
  );
}
