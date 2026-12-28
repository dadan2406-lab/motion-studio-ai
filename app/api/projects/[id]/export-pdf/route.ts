import { isProUser } from "@/lib/subscription";
import { createStoryboardPdf } from "@/lib/storyboard-pdf";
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

function parseStoryboard(value: Json | null): StoryboardScene[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (scene): scene is StoryboardScene =>
      isRecord(scene) &&
      typeof scene.scene === "number" &&
      typeof scene.title === "string" &&
      typeof scene.description === "string" &&
      (scene.visual_prompt === undefined ||
        typeof scene.visual_prompt === "string"),
  );
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await params;
  const auth = await getRequestUser();

  if (auth.kind === "error") {
    console.error("Failed to initialize PDF export authentication:", auth.error);
    return errorResponse("Layanan autentikasi server tidak tersedia.", 500);
  }

  if (auth.kind === "unauthenticated") {
    return errorResponse("Silakan login untuk mengekspor PDF.", 401);
  }

  const { supabase, user } = auth;

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("title, prompt, storyboard")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (projectError) {
    console.error("Failed to load PDF export project:", projectError);
    return errorResponse("Project gagal dimuat.", 500);
  }

  if (!project) {
    return errorResponse("Project tidak ditemukan.", 404);
  }

  let isPro: boolean;
  try {
    isPro = await isProUser(user.id, supabase);
  } catch (error) {
    console.error("Failed to check PDF export subscription:", error);
    return errorResponse(
      "Paket pengguna gagal diperiksa. Coba lagi.",
      500,
    );
  }

  if (!isPro) {
    return errorResponse(
      "Export PDF hanya tersedia untuk paket Pro Active. Upgrade ke Pro untuk menggunakan fitur ini.",
      403,
    );
  }

  try {
    const { blob, filename } = createStoryboardPdf({
      title: project.title,
      prompt: project.prompt,
      storyboard: parseStoryboard(project.storyboard),
    });

    return new Response(blob, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Failed to generate storyboard PDF:", error);
    return errorResponse("PDF gagal dibuat. Coba lagi.", 500);
  }
}
