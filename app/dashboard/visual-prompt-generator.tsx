"use client";

import { useState } from "react";
import Link from "next/link";

type StoryboardScene = {
  scene: number;
  title: string;
  description: string;
  visual_prompt?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoryboardScene(value: unknown): value is StoryboardScene {
  return (
    isRecord(value) &&
    typeof value.scene === "number" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    (value.visual_prompt === undefined ||
      typeof value.visual_prompt === "string")
  );
}

function isStoryboard(value: unknown): value is StoryboardScene[] {
  return Array.isArray(value) && value.every(isStoryboardScene);
}

function isRecordWithError(
  value: unknown,
): value is Record<string, unknown> & { error: string } {
  return isRecord(value) && typeof value.error === "string";
}

export function VisualPromptGenerator({
  projectId,
  scene,
  isPro,
  subscriptionError,
  onSaved,
}: {
  projectId: string;
  scene: StoryboardScene;
  isPro: boolean | null;
  subscriptionError: string | null;
  onSaved?: (storyboard: StoryboardScene[]) => void;
}) {
  const [visualPrompt, setVisualPrompt] = useState(scene.visual_prompt ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function generateVisualPrompt() {
    setIsGenerating(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/visual-prompt`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene: scene.scene }),
        },
      );

      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("Server mengembalikan response yang tidak valid.");
      }

      if (!response.ok) {
        throw new Error(
          isRecordWithError(result)
            ? result.error
            : `Visual prompt gagal dibuat (status ${response.status}).`,
        );
      }

      if (
        !isRecord(result) ||
        typeof result.visualPrompt !== "string" ||
        !isStoryboard(result.storyboard)
      ) {
        throw new Error(
          "Server mengembalikan data visual prompt yang tidak valid.",
        );
      }

      setVisualPrompt(result.visualPrompt);
      onSaved?.(result.storyboard);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Visual prompt gagal dibuat: ${error.message}`
          : "Visual prompt gagal dibuat.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="mt-4">
      {isPro ? (
        <button
          type="button"
          disabled={isGenerating}
          onClick={() => void generateVisualPrompt()}
          className="rounded bg-violet-600 px-4 py-2 text-sm font-semibold transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Generating..." : "Generate Visual Prompt"}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p
            className="inline-flex items-center gap-2 text-sm text-amber-300"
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
            {subscriptionError ??
              "Visual Prompt Generator tersedia untuk paket Pro Active."}
          </p>
          {!subscriptionError && (
            <Link
              href="/pricing"
              className="rounded bg-violet-600 px-4 py-2 text-sm font-semibold transition hover:bg-violet-500"
            >
              Upgrade ke Pro
            </Link>
          )}
        </div>
      )}

      {errorMessage && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {errorMessage}
        </p>
      )}

      {visualPrompt && (
        <div className="mt-4 rounded border border-violet-500/30 bg-violet-950/20 p-4">
          <h4 className="text-sm font-semibold text-violet-200">
            Visual Prompt
          </h4>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-300">
            {visualPrompt}
          </p>
        </div>
      )}
    </div>
  );
}
