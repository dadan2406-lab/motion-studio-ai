"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";
import type { Json } from "@/lib/supabase/database.types";

type StoryboardScene = {
  scene: number;
  title: string;
  description: string;
  visual_prompt?: string;
};

function isStoryboardScene(value: Json): value is StoryboardScene {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.scene === "number" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    (value.visual_prompt === undefined ||
      typeof value.visual_prompt === "string")
  );
}

function parseStoryboard(value: Json[]): StoryboardScene[] {
  return value.filter(isStoryboardScene);
}

function createVisualPrompt(scene: StoryboardScene): string {
  return [
    `Create a cinematic visual for scene ${scene.scene}, "${scene.title}".`,
    `Show: ${scene.description}`,
    "Composition: clear focal point, balanced framing, and a sense of depth.",
    "Lighting: atmospheric cinematic lighting with realistic shadows and highlights.",
    "Style: polished, expressive, high-detail motion design frame; no text or lettering.",
  ].join("\n");
}

export function VisualPromptGenerator({
  projectId,
  scene,
  onSaved,
}: {
  projectId: string;
  scene: StoryboardScene;
  onSaved?: (storyboard: StoryboardScene[]) => void;
}) {
  const [visualPrompt, setVisualPrompt] = useState(scene.visual_prompt ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function generateVisualPrompt() {
    setIsGenerating(true);
    setErrorMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (!user) {
        throw new Error("Silakan login untuk membuat visual prompt.");
      }

      const { data: project, error: projectError } = await supabase
        .from("projects")
        .select("storyboard")
        .eq("id", projectId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (projectError) {
        throw projectError;
      }

      if (!project || !Array.isArray(project.storyboard)) {
        throw new Error("Storyboard project tidak ditemukan.");
      }

      const targetIndex = project.storyboard.findIndex(
        (item) => isStoryboardScene(item) && item.scene === scene.scene,
      );

      if (targetIndex === -1) {
        throw new Error("Scene tidak ditemukan di storyboard project.");
      }

      const targetScene = project.storyboard[targetIndex];
      if (!isStoryboardScene(targetScene)) {
        throw new Error("Data scene tidak valid.");
      }

      const generatedPrompt = createVisualPrompt(targetScene);
      const updatedStoryboard = project.storyboard.map((item, index) =>
        index === targetIndex && isStoryboardScene(item)
          ? { ...item, visual_prompt: generatedPrompt }
          : item,
      );

      const { data: updatedProject, error: updateError } = await supabase
        .from("projects")
        .update({ storyboard: updatedStoryboard })
        .eq("id", projectId)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }

      if (!updatedProject) {
        throw new Error("Visual prompt gagal disimpan ke project.");
      }

      setVisualPrompt(generatedPrompt);
      onSaved?.(parseStoryboard(updatedStoryboard));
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
      <button
        type="button"
        disabled={isGenerating}
        onClick={() => void generateVisualPrompt()}
        className="rounded bg-violet-600 px-4 py-2 text-sm font-semibold transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isGenerating ? "Generating..." : "Generate Visual Prompt"}
      </button>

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
