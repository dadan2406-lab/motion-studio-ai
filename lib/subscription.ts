import { createClient } from "@/lib/supabase/server";

export type CurrentPlan = {
  plan: "free" | "pro";
  status: "active" | "inactive";
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const FREE_PLAN: CurrentPlan = {
  plan: "free",
  status: "inactive",
};

export async function getCurrentPlan(
  userId: string,
  supabaseClient?: SupabaseClient,
): Promise<CurrentPlan> {
  const client = supabaseClient ?? (await createClient());
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    throw new Error(`Gagal memverifikasi sesi pengguna: ${userError.message}`);
  }

  if (!user || user.id !== userId) {
    throw new Error("Sesi pengguna tidak valid untuk memeriksa paket.");
  }

  const { data, error } = await client
    .from("subscriptions")
    .select("plan, status")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return { ...FREE_PLAN };
  }

  return {
    plan: data.plan === "pro" ? "pro" : "free",
    status: data.status === "active" ? "active" : "inactive",
  };
}

export async function isProUser(
  userId: string,
  supabaseClient?: SupabaseClient,
): Promise<boolean> {
  const currentPlan = await getCurrentPlan(userId, supabaseClient);
  return currentPlan.plan === "pro" && currentPlan.status === "active";
}
