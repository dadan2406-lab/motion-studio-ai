import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

type StoryboardScene = {
  scene: number;
  title: string;
  description: string;
  visual_prompt?: string;
};

function isRecord(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("Failed to verify storyboard template session:", userError);
    return errorResponse("Gagal memverifikasi sesi pengguna.", 500);
  }

  if (!user) {
    return errorResponse("Silakan login untuk membuat storyboard.", 401);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return errorResponse("Request tidak berisi JSON yang valid.", 400);
  }

  if (!isUnknownRecord(requestBody)) {
    return errorResponse("Data request tidak valid.", 400);
  }

  const projectId =
    typeof requestBody.projectId === "string"
      ? requestBody.projectId.trim()
      : "";
  const title =
    typeof requestBody.title === "string" ? requestBody.title.trim() : "";
  const prompt =
    typeof requestBody.prompt === "string" ? requestBody.prompt.trim() : "";

  if (!projectId || !title || !prompt) {
    return errorResponse(
      "Project, nama project, dan prompt harus diisi.",
      400,
    );
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("storyboard")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (projectError) {
    console.error("Failed to load storyboard template project:", projectError);
    return errorResponse("Project gagal dimuat.", 500);
  }

  if (!project) {
    return errorResponse("Project tidak ditemukan.", 404);
  }

  const previousScenes = Array.isArray(project.storyboard)
    ? project.storyboard
    : [];
  const scenes: StoryboardScene[] = [
    {
      scene: 1,
      title: "Pembuka",
      description: `Perkenalkan ${title} dengan visual yang menarik perhatian dan menampilkan gagasan utama: ${prompt}.`,
    },
    {
      scene: 2,
      title: "Pengembangan",
      description: `Kembangkan gagasan ${prompt} melalui gerak, komposisi, dan perubahan visual yang jelas.`,
    },
    {
      scene: 3,
      title: "Penutup",
      description: `Akhiri ${title} dengan visual yang kuat, rangkum gagasan ${prompt}, lalu beri ruang untuk transisi akhir.`,
    },
  ].map((scene, index) => {
    const previousScene = previousScenes[index];
    if (
      isRecord(previousScene) &&
      previousScene.scene === scene.scene &&
      typeof previousScene.visual_prompt === "string"
    ) {
      return { ...scene, visual_prompt: previousScene.visual_prompt };
    }
    return scene;
  });

  const { data: savedProject, error: updateError } = await supabase
    .from("projects")
    .update({ title, prompt, storyboard: scenes })
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Failed to save storyboard template:", updateError);
    return errorResponse("Storyboard template gagal disimpan.", 500);
  }

  if (!savedProject) {
    return errorResponse(
      "Storyboard template dibuat, tetapi project tidak dapat diperbarui.",
      404,
    );
  }

  return Response.json({ storyboard: scenes });
}
