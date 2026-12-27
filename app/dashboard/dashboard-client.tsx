"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import type { Json } from "@/lib/supabase/database.types";
import {
  FREE_PROJECT_LIMIT,
  FREE_PROJECT_LIMIT_MESSAGE,
} from "@/lib/project-limits";
import { LogoutButton } from "./logout-button";
import { VisualPromptGenerator } from "./visual-prompt-generator";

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function LockedFeature({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-amber-200">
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
      {children}
    </span>
  );
}

function isStoryboard(value: unknown): value is StoryboardScene[] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(
      (scene, index) =>
        isRecord(scene) &&
        scene.scene === index + 1 &&
        typeof scene.title === "string" &&
        typeof scene.description === "string",
    )
  );
}

type ProjectsResult =
  | { data: Project[]; error: null }
  | { data: null; error: string };

async function fetchProjects(): Promise<ProjectsResult> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      throw userError;
    }

    if (!user) {
      return { data: null, error: "Silakan login untuk melihat project." };
    }

    const { data, error } = await supabase
      .from("projects")
      .select("id, title, prompt, storyboard, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error("Project gagal dimuat.");
    }

    return {
      data: data.map((project) => ({
        ...project,
        storyboard: parseStoryboard(project.storyboard),
      })),
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Project gagal dimuat.",
    };
  }
}

export default function DashboardClient({
  userEmail,
  isPro,
  subscriptionError,
}: {
  userEmail: string | null;
  isPro: boolean | null;
  subscriptionError: string | null;
}) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [isUpdatingProject, setIsUpdatingProject] = useState(false);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [storyboardGenerator, setStoryboardGenerator] = useState<
    "ai" | "template" | null
  >(null);
  const [storyboardError, setStoryboardError] = useState("");
  const [storyboardMessage, setStoryboardMessage] = useState("");

  useEffect(() => {
    let isActive = true;

    void fetchProjects().then((result) => {
      if (!isActive) {
        return;
      }

      if (result.data === null) {
        setProjectsError(result.error);
      } else {
        setProjects(result.data);
      }
      setIsLoadingProjects(false);
    });

    return () => {
      isActive = false;
    };
  }, []);

  async function refreshProjects() {
    setIsLoadingProjects(true);
    setProjectsError("");

    const result = await fetchProjects();
    if (result.data === null) {
      setProjectsError(result.error);
    } else {
      setProjects(result.data);
    }
    setIsLoadingProjects(false);
  }

  async function saveProject() {
    if (isSavingProject || isLoadingProjects || isPro === null) {
      return;
    }

    setIsSavingProject(true);
    setSaveMessage("Menyimpan project...");
    setSaveError("");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, prompt }),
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
            : `Project gagal disimpan (status ${response.status}).`;
        setSaveError(message);
        setSaveMessage("");
        if (response.status === 409) {
          await refreshProjects();
        }
        return;
      }

      setTitle("");
      setPrompt("");
      await refreshProjects();
      setSaveMessage("Project berhasil disimpan.");
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? `Project gagal disimpan: ${error.message}`
          : "Project gagal disimpan. Coba lagi.",
      );
      setSaveMessage("");
    } finally {
      setIsSavingProject(false);
    }
  }

  function editProject(project: Project) {
    setTitle(project.title);
    setPrompt(project.prompt);
    setEditingProjectId(project.id);
    setStoryboardError("");
    setStoryboardMessage("");
    setSaveMessage("");
    setSaveError("");
  }

  function cancelEdit() {
    setTitle("");
    setPrompt("");
    setEditingProjectId(null);
    setStoryboardError("");
    setStoryboardMessage("");
  }

  async function updateProject() {
    if (!editingProjectId || isGeneratingStoryboard) {
      return;
    }

    setIsUpdatingProject(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (!user) {
        throw new Error("Silakan login untuk mengubah project.");
      }

      const { data, error } = await supabase
        .from("projects")
        .update({ title, prompt })
        .eq("id", editingProjectId)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error("Project tidak ditemukan atau tidak dapat diubah.");
      }

      cancelEdit();
      await refreshProjects();
      alert("Project berhasil diperbarui!");
    } catch (error) {
      alert(
        error instanceof Error
          ? `Project gagal diperbarui: ${error.message}`
          : "Project gagal diperbarui.",
      );
    } finally {
      setIsUpdatingProject(false);
    }
  }

  async function generateStoryboard(generator: "ai" | "template") {
    if (!editingProjectId) {
      return;
    }

    const normalizedPrompt = prompt.trim();
    if (!normalizedPrompt) {
      setStoryboardError("Tulis prompt sebelum membuat storyboard.");
      setStoryboardMessage("");
      return;
    }

    setIsGeneratingStoryboard(true);
    setStoryboardGenerator(generator);
    setStoryboardError("");
    setStoryboardMessage("Menyusun storyboard...");

    try {
      const endpoint =
        generator === "ai" ? "/api/storyboard" : "/api/storyboard/template";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: editingProjectId,
          title,
          prompt: normalizedPrompt,
        }),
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
            : `Storyboard gagal dibuat (status ${response.status}).`;
        throw new Error(message);
      }

      if (!isRecord(result) || !isStoryboard(result.storyboard)) {
        throw new Error("Server tidak mengembalikan tiga scene yang valid.");
      }

      const storyboard = result.storyboard;

      setPrompt(normalizedPrompt);
      setProjects((currentProjects) =>
        currentProjects.map((project) =>
          project.id === editingProjectId
            ? { ...project, title, prompt: normalizedPrompt, storyboard }
            : project,
        ),
      );
      setStoryboardMessage(
        generator === "ai"
          ? "Storyboard berhasil dibuat dengan OpenAI dan disimpan."
          : "Storyboard template berhasil dibuat dan disimpan.",
      );
    } catch (error) {
      setStoryboardError(
        error instanceof Error
          ? `Storyboard gagal dibuat: ${error.message}`
          : "Storyboard gagal dibuat. Coba lagi.",
      );
      setStoryboardMessage("");
    } finally {
      setIsGeneratingStoryboard(false);
      setStoryboardGenerator(null);
    }
  }

  async function deleteProject(projectId: string) {
    setDeletingProjectId(projectId);
    setDeleteError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (!user) {
        throw new Error("Silakan login untuk menghapus project.");
      }

      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", projectId)
        .eq("user_id", user.id);

      if (error) {
        throw error;
      }

      if (editingProjectId === projectId) {
        cancelEdit();
      }

      await refreshProjects();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? `Project gagal dihapus: ${error.message}`
          : "Project gagal dihapus.",
      );
    } finally {
      setDeletingProjectId(null);
    }
  }

  const editingProject =
    projects.find((project) => project.id === editingProjectId) ?? null;

  return (
    <main className="min-h-screen bg-black text-white p-8">
      <header className="flex items-start justify-between gap-4">
        <h1 className="text-4xl font-bold">
          Motion Studio AI Dashboard
        </h1>
      </header>

      <section
        aria-label="Profil pengguna"
        className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded border border-gray-700 bg-gray-900 p-4"
      >
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Email
            </p>
            <p className="mt-1 break-all text-sm text-white">
              {userEmail ?? "Email tidak tersedia"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Jumlah Project
            </p>
            <p className="mt-1 text-sm font-semibold text-white" aria-live="polite">
              {isLoadingProjects
                ? "Memuat..."
                : projectsError
                  ? "—"
                  : projects.length}
            </p>
          </div>
        </div>
        <LogoutButton />
      </section>

      <section
        aria-label="Paket dan kuota project"
        className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded border border-gray-700 bg-gray-900 p-4"
      >
        {isPro ? (
          <div>
            <p className="font-semibold text-violet-300">Paket Pro Active</p>
            <p className="mt-1 text-sm text-gray-300">Unlimited Projects</p>
            <p className="mt-2 text-sm text-gray-300">
              AI Storyboard · Visual Prompt Generator · Export PDF
            </p>
          </div>
        ) : (
          <>
            <div>
              {subscriptionError ? (
                <p className="font-semibold text-red-300" role="alert">
                  Status paket tidak dapat diverifikasi.
                </p>
              ) : (
                <p className="font-semibold text-white">
                  Project digunakan:{" "}
                  {isLoadingProjects
                    ? "Memuat..."
                    : projectsError
                      ? "—"
                      : `${projects.length}/${FREE_PROJECT_LIMIT}`}
                </p>
              )}
              {subscriptionError && (
                <p className="mt-1 text-sm text-red-400" role="alert">
                  {subscriptionError}
                </p>
              )}
              {!isLoadingProjects &&
                !subscriptionError &&
                !projectsError &&
                projects.length >= FREE_PROJECT_LIMIT && (
                  <p className="mt-2 max-w-xl text-sm text-amber-300">
                    {FREE_PROJECT_LIMIT_MESSAGE}
                  </p>
                )}
            </div>
            <div className="flex flex-col items-start gap-3">
              <div className="flex flex-wrap gap-4">
                <LockedFeature>AI Storyboard</LockedFeature>
                <LockedFeature>Visual Prompt Generator</LockedFeature>
                <LockedFeature>Export PDF</LockedFeature>
              </div>
              <Link
                href="/pricing"
                className="rounded bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-500"
              >
                Upgrade ke Pro
              </Link>
            </div>
          </>
        )}
      </section>

      <p className="mt-4 text-gray-400">
        Buat project motion pertama Anda.
      </p>

      <div className="mt-8 max-w-2xl space-y-4">
        <input
          type="text"
          placeholder="Nama Project"
          className="w-full rounded border border-gray-700 bg-gray-900 p-3"
          value={title}
          disabled={isGeneratingStoryboard || isSavingProject}
          onChange={(e) => setTitle(e.target.value)}
        />

        <textarea
          placeholder="Masukkan prompt motion..."
          className="w-full rounded border border-gray-700 bg-gray-900 p-3 h-40"
          value={prompt}
          disabled={isGeneratingStoryboard || isSavingProject}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <button
          type="button"
          disabled={
            isSavingProject ||
            isUpdatingProject ||
            isGeneratingStoryboard ||
            (!editingProjectId && isPro === null) ||
            (!editingProjectId && isLoadingProjects) ||
            (!editingProjectId &&
              !isPro &&
              projects.length >= FREE_PROJECT_LIMIT)
          }
          className="rounded bg-blue-600 px-6 py-3 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => void (editingProjectId ? updateProject() : saveProject())}
        >
          {isSavingProject
            ? "Menyimpan..."
            : isUpdatingProject
              ? "Memperbarui..."
              : editingProjectId
                ? "Update Project"
                : "Simpan Project"}
        </button>
        {saveMessage && (
          <p className="text-sm text-emerald-400" role="status">
            {saveMessage}
          </p>
        )}
        {saveError && (
          <p className="text-sm text-red-400" role="alert">
            {saveError}
          </p>
        )}
        {editingProjectId && (
          <button
            type="button"
            disabled={isUpdatingProject || isGeneratingStoryboard}
            className="ml-3 rounded border border-gray-600 px-6 py-3 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={cancelEdit}
          >
            Batal Edit
          </button>
        )}
        {editingProject && (
          <section className="rounded border border-gray-700 bg-gray-900 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Storyboard tersimpan</h2>
              <div className="flex flex-wrap gap-2">
                {isPro && (
                  <button
                    type="button"
                    disabled={isGeneratingStoryboard || isUpdatingProject}
                    className="rounded bg-violet-600 px-4 py-2 text-sm font-semibold hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void generateStoryboard("ai")}
                  >
                    {storyboardGenerator === "ai"
                      ? "Generating..."
                      : "Generate AI Storyboard"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isGeneratingStoryboard || isUpdatingProject}
                  className="rounded border border-violet-500 px-4 py-2 text-sm font-semibold text-violet-200 hover:bg-violet-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => void generateStoryboard("template")}
                >
                  {storyboardGenerator === "template"
                    ? "Membuat template..."
                    : "Gunakan Storyboard Template"}
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-400">
              Template dapat digunakan tanpa layanan AI eksternal.
            </p>
            {storyboardError ? (
              <p className="mt-3 text-sm text-red-400" role="alert">
                {storyboardError}
              </p>
            ) : storyboardMessage ? (
              <p
                className={`mt-3 text-sm ${
                  isGeneratingStoryboard ? "text-gray-400" : "text-emerald-400"
                }`}
                role="status"
              >
                {storyboardMessage}
              </p>
            ) : null}
            {editingProject.storyboard.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {editingProject.storyboard.map((scene) => (
                  <li
                    key={scene.scene}
                    className="rounded border border-gray-700 p-3"
                  >
                    <h3 className="font-medium">
                      Scene {scene.scene}: {scene.title}
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-gray-300">
                      {scene.description}
                    </p>
                    <VisualPromptGenerator
                      projectId={editingProject.id}
                      scene={scene}
                      isPro={isPro}
                      subscriptionError={subscriptionError}
                      onSaved={(storyboard) =>
                        setProjects((currentProjects) =>
                          currentProjects.map((project) =>
                            project.id === editingProject.id
                              ? { ...project, storyboard }
                              : project,
                          ),
                        )
                      }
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
        )}
      </div>

      <section className="mt-12 max-w-2xl">
        <h2 className="text-2xl font-semibold">Project Anda</h2>

        {deleteError && (
          <p className="mt-4 text-red-400" role="alert">
            {deleteError}
          </p>
        )}

        {isLoadingProjects ? (
          <p className="mt-4 text-gray-400" role="status">
            Memuat project...
          </p>
        ) : projectsError ? (
          <p className="mt-4 text-red-400" role="alert">
            {projectsError}
          </p>
        ) : projects.length === 0 ? (
          <p className="mt-4 text-gray-400">
            Belum ada project. Project yang Anda simpan akan muncul di sini.
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {projects.map((project) => (
              <li
                key={project.id}
                className="rounded border border-gray-700 bg-gray-900 p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <h3 className="font-semibold">{project.title}</h3>
                  <div className="flex shrink-0 gap-2">
                    <Link
                      href={`/dashboard/project/${project.id}`}
                      className="rounded border border-violet-500/40 px-3 py-1 text-sm text-violet-300 transition hover:bg-violet-500/10"
                    >
                      Detail
                    </Link>
                    <button
                      type="button"
                      disabled={
                        isUpdatingProject ||
                        isGeneratingStoryboard ||
                        deletingProjectId !== null
                      }
                      onClick={() => editProject(project)}
                      className="rounded border border-blue-500/40 px-3 py-1 text-sm text-blue-300 transition hover:bg-blue-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Buka / Edit
                    </button>
                    <button
                      type="button"
                      disabled={
                        deletingProjectId !== null ||
                        isUpdatingProject ||
                        isGeneratingStoryboard
                      }
                      onClick={() => void deleteProject(project.id)}
                      className="rounded border border-red-500/40 px-3 py-1 text-sm text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingProjectId === project.id ? "Menghapus..." : "Hapus"}
                    </button>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-gray-300">
                  {project.prompt}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
