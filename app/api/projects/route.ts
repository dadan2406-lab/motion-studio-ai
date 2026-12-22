import { createClient } from "@/lib/supabase/server";
import {
  FREE_PROJECT_LIMIT,
  FREE_PROJECT_LIMIT_MESSAGE,
} from "@/lib/project-limits";
import { isProUser } from "@/lib/subscription";

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("Failed to verify project creator session:", userError);
    return errorResponse("Gagal memverifikasi sesi pengguna.", 500);
  }

  if (!user) {
    return errorResponse("Silakan login untuk membuat project.", 401);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return errorResponse("Request tidak berisi JSON yang valid.", 400);
  }

  if (!isRecord(requestBody)) {
    return errorResponse("Data request tidak valid.", 400);
  }

  const title =
    typeof requestBody.title === "string" ? requestBody.title.trim() : "";
  const prompt =
    typeof requestBody.prompt === "string" ? requestBody.prompt.trim() : "";

  if (!title || !prompt) {
    return errorResponse("Nama project dan prompt harus diisi.", 400);
  }

  let isPro: boolean;
  try {
    isPro = await isProUser(user.id, supabase);
  } catch (error) {
    console.error("Failed to check project creator subscription:", error);
    return errorResponse("Paket pengguna gagal diperiksa. Coba lagi.", 500);
  }

  if (!isPro) {
    const { count, error } = await supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if (error) {
      console.error("Failed to count projects before creation:", error);
      return errorResponse("Kuota project gagal diperiksa. Coba lagi.", 500);
    }

    if (count === null) {
      console.error("Project count query returned no exact count.");
      return errorResponse("Kuota project gagal diperiksa. Coba lagi.", 500);
    }

    if (count >= FREE_PROJECT_LIMIT) {
      return errorResponse(FREE_PROJECT_LIMIT_MESSAGE, 409);
    }
  }

  const { data: project, error: insertError } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      title,
      prompt,
      storyboard: [],
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.message.includes("FREE_PROJECT_LIMIT_REACHED")) {
      return errorResponse(FREE_PROJECT_LIMIT_MESSAGE, 409);
    }

    console.error("Failed to create project:", insertError);
    return errorResponse("Project gagal disimpan. Coba lagi.", 500);
  }

  return Response.json({ id: project.id }, { status: 201 });
}
