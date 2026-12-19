"use client";

import { useState } from "react";
import Script from "next/script";

type SnapCallbacks = {
  onSuccess: () => void;
  onPending: () => void;
  onError: () => void;
  onClose: () => void;
};

declare global {
  interface Window {
    snap?: {
      pay: (snapToken: string, callbacks: SnapCallbacks) => void;
    };
  }
}

type TransactionResult = {
  snapToken: string;
  orderId: string;
};

type PaymentFeedback = {
  status: "info" | "success" | "pending" | "error";
  message: string;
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
  const [paymentFeedback, setPaymentFeedback] =
    useState<PaymentFeedback | null>(null);
  const [isSnapReady, setIsSnapReady] = useState(false);
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;

  async function createTransaction() {
    setIsLoading(true);
    setErrorMessage(null);
    setPaymentFeedback(null);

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

      if (!window.snap) {
        throw new Error("Midtrans Snap belum siap. Silakan coba lagi.");
      }

      let callbackHandled = false;
      setPaymentFeedback({
        status: "info",
        message: "Popup pembayaran sedang dibuka...",
      });
      window.snap.pay(result.snapToken, {
        onSuccess: () => {
          callbackHandled = true;
          setPaymentFeedback({
            status: "success",
            message:
              "Pembayaran berhasil. Paket Pro akan aktif setelah pembayaran diverifikasi oleh Midtrans.",
          });
        },
        onPending: () => {
          callbackHandled = true;
          setPaymentFeedback({
            status: "pending",
            message:
              "Pembayaran menunggu penyelesaian. Paket Pro aktif setelah Midtrans mengonfirmasi pembayaran.",
          });
        },
        onError: () => {
          callbackHandled = true;
          setPaymentFeedback({
            status: "error",
            message:
              "Pembayaran belum berhasil. Silakan coba lagi atau pilih metode pembayaran lain.",
          });
        },
        onClose: () => {
          if (!callbackHandled) {
            setPaymentFeedback({
              status: "info",
              message:
                "Popup pembayaran ditutup. Jika pembayaran sudah dilakukan, status akan diperbarui setelah dikonfirmasi Midtrans.",
            });
          }
        },
      });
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
      {clientKey && (
        <Script
          src="https://app.sandbox.midtrans.com/snap/snap.js"
          data-client-key={clientKey}
          strategy="afterInteractive"
          onReady={() => setIsSnapReady(true)}
          onError={() => {
            setErrorMessage(
              "Gagal memuat pembayaran Midtrans Sandbox. Silakan muat ulang halaman.",
            );
          }}
        />
      )}

      {!clientKey && (
        <p role="alert" className="mb-3 text-center text-xs text-red-300">
          NEXT_PUBLIC_MIDTRANS_CLIENT_KEY belum dikonfigurasi.
        </p>
      )}

      <button
        type="button"
        onClick={createTransaction}
        disabled={isLoading || !clientKey || !isSnapReady}
        className="w-full rounded-xl border border-violet-300/20 bg-violet-500/20 px-5 py-3 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading
          ? "Membuka pembayaran..."
          : !isSnapReady
            ? "Memuat Midtrans Sandbox..."
            : "Upgrade ke Pro"}
      </button>

      {errorMessage && (
        <p role="alert" className="mt-3 text-center text-xs text-red-300">
          {errorMessage}
        </p>
      )}

      {paymentFeedback && (
        <p
          role={paymentFeedback.status === "error" ? "alert" : "status"}
          className={`mt-3 text-center text-xs ${
            paymentFeedback.status === "success"
              ? "text-emerald-300"
              : paymentFeedback.status === "pending"
                ? "text-amber-300"
                : paymentFeedback.status === "error"
                  ? "text-red-300"
                  : "text-white/70"
          }`}
        >
          {paymentFeedback.message}
        </p>
      )}
    </div>
  );
}
