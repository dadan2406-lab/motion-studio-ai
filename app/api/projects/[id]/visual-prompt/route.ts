import { isProUser } from "@/lib/subscription";
import { getRequestUser } from "@/lib/supabase/request-user";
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

function isStoryboardScene(value: Json): value is StoryboardScene {
  return (
    isRecord(value) &&
    typeof value.scene === "number" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    (value.visual_prompt === undefined ||
      typeof value.visual_prompt === "string")
  );
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params;
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return errorResponse("Request tidak berisi JSON yang valid.", 400);
  }

  const sceneNumber = isUnknownRecord(requestBody)
    ? typeof requestBody.scene === "number"
      ? requestBody.scene
      : null
    : null;
  if (sceneNumber === null || !Number.isInteger(sceneNumber)) {
    return errorResponse("Nomor scene tidak valid.", 400);
  }

  const auth = await getRequestUser();

  if (auth.kind === "error") {
    console.error("Failed to initialize visual prompt authentication:", auth.error);
    return errorResponse("Layanan autentikasi server tidak tersedia.", 500);
  }

  if (auth.kind === "unauthenticated") {
    return errorResponse("Silakan login untuk membuat visual prompt.", 401);
  }

  const { supabase, user } = auth;

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("storyboard")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (projectError) {
    console.error("Failed to load visual prompt project:", projectError);
    return errorResponse("Project gagal dimuat.", 500);
  }

  if (!project || !Array.isArray(project.storyboard)) {
    return errorResponse("Storyboard project tidak ditemukan.", 404);
  }

  let isPro: boolean;
  try {
    isPro = await isProUser(user.id, supabase);
  } catch (error) {
    console.error("Failed to check visual prompt subscription:", error);
    return errorResponse(
      "Paket pengguna gagal diperiksa. Coba lagi.",
      500,
    );
  }

  if (!isPro) {
    return errorResponse(
      "Visual Prompt Generator hanya tersedia untuk paket Pro Active. Upgrade ke Pro untuk menggunakan fitur ini.",
      403,
    );
  }

  const storyboard = project.storyboard;
  const targetIndex = storyboard.findIndex(
    (scene) => isStoryboardScene(scene) && scene.scene === sceneNumber,
  );
  if (targetIndex === -1) {
    return errorResponse("Scene tidak ditemukan di storyboard.", 404);
  }

  const targetScene = storyboard[targetIndex];
  if (!isStoryboardScene(targetScene)) {
    return errorResponse("Data scene tidak valid.", 400);
  }

  const generatedPrompt = createVisualPrompt(targetScene);
  const updatedStoryboard = storyboard.map((scene, index) =>
    index === targetIndex && isStoryboardScene(scene)
      ? { ...scene, visual_prompt: generatedPrompt }
      : scene,
  );
  const { data: updatedProject, error: updateError } = await supabase
    .from("projects")
    .update({ storyboard: updatedStoryboard })
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("Failed to save visual prompt:", updateError);
    return errorResponse("Visual prompt gagal disimpan.", 500);
  }

  if (!updatedProject) {
    return errorResponse("Project tidak ditemukan saat menyimpan.", 404);
  }

  return Response.json({
    visualPrompt: generatedPrompt,
    storyboard: updatedStoryboard,
  });
}
