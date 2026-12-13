import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { LogoutButton } from "../../logout-button";
import { VisualPromptGenerator } from "../../visual-prompt-generator";
import { ExportStoryboardPdf } from "../../export-storyboard-pdf";
import { ExportProjectJson } from "../../export-project-json";

type StoryboardScene = {
  scene: number;
  title: string;
  description: string;
  visual_prompt?: string;
};

type Project = {
  id: string;
  title: string;
  prompt: string;
  storyboard: StoryboardScene[];
  created_at: string;
};

type ProjectResult =
  | { project: Project; error: null }
  | { project: null; error: string };

function parseStoryboard(value: Json | null): StoryboardScene[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (scene): scene is StoryboardScene =>
      typeof scene === "object" &&
      scene !== null &&
      !Array.isArray(scene) &&
      typeof scene.scene === "number" &&
      typeof scene.title === "string" &&
      typeof scene.description === "string" &&
      (scene.visual_prompt === undefined ||
        typeof scene.visual_prompt === "string"),
  );
}

async function fetchProject(id: string): Promise<ProjectResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("projects")
    .select("id, title, prompt, storyboard, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return { project: null, error: `Project gagal dimuat: ${error.message}` };
  }

  if (!data) {
    return { project: null, error: "Project tidak ditemukan." };
  }

  return {
    project: {
      ...data,
      storyboard: parseStoryboard(data.storyboard),
    },
    error: null,
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await fetchProject(id);

  return (
    <main className="min-h-screen bg-black p-8 text-white">
      <header className="flex items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="text-sm text-blue-300 transition hover:text-blue-200"
          >
            &larr; Kembali ke Dashboard
          </Link>
          <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
            Detail Project
          </h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {result.project && (
            <>
              <ExportStoryboardPdf projectId={result.project.id} />
              <ExportProjectJson projectId={result.project.id} />
            </>
          )}
          <LogoutButton />
        </div>
      </header>

      {result.project ? (
        <article className="mt-8 max-w-3xl space-y-6">
          <section className="rounded border border-gray-700 bg-gray-900 p-6">
            <h2 className="text-2xl font-semibold break-words">
              {result.project.title}
            </h2>
            <p className="mt-4 whitespace-pre-wrap break-words text-gray-300">
              {result.project.prompt}
            </p>
            <p className="mt-6 border-t border-gray-700 pt-4 text-sm text-gray-400">
              Dibuat{" "}
              <time dateTime={result.project.created_at}>
                {result.project.created_at.slice(0, 10)}
              </time>
            </p>
          </section>

          <section className="rounded border border-gray-700 bg-gray-900 p-6">
            <h2 className="text-xl font-semibold">Storyboard</h2>
            {result.project.storyboard.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {result.project.storyboard.map((scene) => (
                  <li
                    key={scene.scene}
                    className="rounded border border-gray-700 bg-black/30 p-4"
                  >
                    <h3 className="font-medium">
                      Scene {scene.scene}: {scene.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-300">
                      {scene.description}
                    </p>
                    <VisualPromptGenerator
                      projectId={result.project.id}
                      scene={scene}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-gray-400">
                Belum ada storyboard untuk project ini.
              </p>
            )}
          </section>
        </article>
      ) : (
        <p
          className="mt-8 max-w-3xl rounded border border-red-500/30 bg-red-950/30 p-4 text-red-300"
          role="alert"
        >
          {result.error}
        </p>
      )}
    </main>
  );
}
