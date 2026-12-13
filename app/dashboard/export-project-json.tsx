"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

function createFilename(title: string) {
  const safeTitle = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .trim()
    .replace(/[. ]+$/g, "");

  return `project-${safeTitle || "project"}.json`;
}

export function ExportProjectJson({ projectId }: { projectId: string }) {
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function exportJson() {
    setIsExporting(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, prompt, storyboard, created_at")
        .eq("id", projectId)
        .maybeSingle();

      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("Project tidak ditemukan.");
      }

      const json = JSON.stringify(
        {
          id: data.id,
          title: data.title,
          prompt: data.prompt,
          storyboard: data.storyboard,
          created_at: data.created_at,
        },
        null,
        2,
      );
      const url = URL.createObjectURL(
        new Blob([json], { type: "application/json;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = createFilename(data.title);
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `JSON gagal diekspor: ${error.message}`
          : "JSON gagal diekspor.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="text-right">
      <button
        type="button"
        disabled={isExporting}
        onClick={() => void exportJson()}
        className="rounded border border-gray-600 px-4 py-2 text-sm font-semibold transition hover:border-gray-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isExporting ? "Mengekspor..." : "Export JSON"}
      </button>
      {errorMessage && (
        <p className="mt-2 text-sm text-red-400" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
