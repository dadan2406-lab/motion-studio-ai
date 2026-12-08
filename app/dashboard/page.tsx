"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { LogoutButton } from "./logout-button";

type Project = {
  id: string;
  title: string;
  prompt: string;
  created_at: string;
};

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
      .select("id, title, prompt, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error("Project gagal dimuat.");
    }

    return { data, error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Project gagal dimuat.",
    };
  }
}

export default function DashboardPage() {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [isUpdatingProject, setIsUpdatingProject] = useState(false);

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
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Silakan login terlebih dahulu");
      return;
    }

    const { error } = await supabase.from("projects").insert({
      title,
      prompt,
      user_id: user.id,
    });

    if (error) {
      alert(error.message);
      return;
    }

    alert("Project berhasil disimpan!");

    setTitle("");
    setPrompt("");
    await refreshProjects();
  }

  function editProject(project: Project) {
    setTitle(project.title);
    setPrompt(project.prompt);
    setEditingProjectId(project.id);
  }

  function cancelEdit() {
    setTitle("");
    setPrompt("");
    setEditingProjectId(null);
  }

  async function updateProject() {
    if (!editingProjectId) {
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

  return (
    <main className="min-h-screen bg-black text-white p-8">
      <header className="flex items-start justify-between gap-4">
        <h1 className="text-4xl font-bold">
          Motion Studio AI Dashboard
        </h1>
        <LogoutButton />
      </header>

      <p className="mt-4 text-gray-400">
        Buat project motion pertama Anda.
      </p>

      <div className="mt-8 max-w-2xl space-y-4">
        <input
          type="text"
          placeholder="Nama Project"
          className="w-full rounded border border-gray-700 bg-gray-900 p-3"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <textarea
          placeholder="Masukkan prompt motion..."
          className="w-full rounded border border-gray-700 bg-gray-900 p-3 h-40"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <button
          type="button"
          disabled={isUpdatingProject}
          className="rounded bg-blue-600 px-6 py-3 hover:bg-blue-700"
          onClick={() => void (editingProjectId ? updateProject() : saveProject())}
        >
          {isUpdatingProject
            ? "Memperbarui..."
            : editingProjectId
              ? "Update Project"
              : "Simpan Project"}
        </button>
        {editingProjectId && (
          <button
            type="button"
            disabled={isUpdatingProject}
            className="ml-3 rounded border border-gray-600 px-6 py-3 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={cancelEdit}
          >
            Batal Edit
          </button>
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
                    <button
                      type="button"
                      disabled={isUpdatingProject || deletingProjectId !== null}
                      onClick={() => editProject(project)}
                      className="rounded border border-blue-500/40 px-3 py-1 text-sm text-blue-300 transition hover:bg-blue-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={deletingProjectId !== null || isUpdatingProject}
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
