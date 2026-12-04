"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ActionState = {
  message: string;
  status: "idle" | "success" | "error";
};

export async function createMotion(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const promptValue = formData.get("prompt");

  if (typeof promptValue !== "string" || !promptValue.trim()) {
    return { status: "error", message: "Tulis prompt sebelum menyimpan." };
  }

  const prompt = promptValue.trim();
  if (prompt.length > 2000) {
    return { status: "error", message: "Prompt maksimal 2.000 karakter." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase.from("motions").insert({
    user_id: user.id,
    prompt,
  });

  if (error) {
    return { status: "error", message: `Prompt gagal disimpan: ${error.message}` };
  }

  revalidatePath("/dashboard");
  return { status: "success", message: "Prompt berhasil disimpan." };
}

export async function deleteMotion(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const motionId = formData.get("id");
  if (
    typeof motionId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      motionId,
    )
  ) {
    return { status: "error", message: "Motion yang dipilih tidak valid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase
    .from("motions")
    .delete()
    .eq("id", motionId)
    .eq("user_id", user.id);

  if (error) {
    return { status: "error", message: `Motion gagal dihapus: ${error.message}` };
  }

  revalidatePath("/dashboard");
  return { status: "success", message: "Motion berhasil dihapus." };
}
