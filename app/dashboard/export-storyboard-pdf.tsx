"use client";

import Link from "next/link";
import { useState } from "react";

export function ExportStoryboardPdf({
  projectId,
  isPro,
  subscriptionError,
}: {
  projectId: string;
  isPro: boolean | null;
  subscriptionError: string | null;
}) {
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function exportPdf() {
    setIsExporting(true);
    setErrorMessage("");

    try {
      const response = await fetch(`/api/projects/${projectId}/export-pdf`);
      if (!response.ok) {
        let message = `PDF gagal diekspor (status ${response.status}).`;
        try {
          const result: unknown = await response.json();
          if (
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
          ) {
            message = result.error;
          }
        } catch {
          // Keep the status-based error when the server response is not JSON.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition");
      const filename =
        disposition?.match(/filename="([^"]+)"/i)?.[1] ??
        "storyboard-storyboard.pdf";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `PDF gagal diekspor: ${error.message}`
          : "PDF gagal diekspor.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  if (!isPro) {
    return (
      <div className="text-right">
        <p
          className="mb-2 inline-flex items-center gap-2 text-sm text-amber-300"
          role={subscriptionError ? "alert" : undefined}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4 shrink-0"
          >
            <rect
              x="4.5"
              y="8.5"
              width="11"
              height="8"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M7 8.5V6a3 3 0 0 1 6 0v2.5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
          {subscriptionError ?? "Export PDF tersedia untuk paket Pro Active."}
        </p>
        {subscriptionError ? (
          <button
            type="button"
            disabled
            className="rounded border border-gray-700 px-4 py-2 text-sm text-gray-500"
          >
            Export PDF
          </button>
        ) : (
          <Link
            href="/pricing"
            className="inline-block rounded bg-violet-600 px-4 py-2 text-sm font-semibold transition hover:bg-violet-500"
          >
            Upgrade ke Pro
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="text-right">
      <button
        type="button"
        disabled={isExporting}
        onClick={() => void exportPdf()}
        className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isExporting ? "Mengekspor..." : "Export PDF"}
      </button>
      {errorMessage && (
        <p className="mt-2 text-sm text-red-400" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
