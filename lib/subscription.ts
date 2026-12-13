import { createClient } from "@/lib/supabase/server";

export type CurrentPlan = {
  plan: "free" | "pro";
  status: "active" | "inactive";
};

const FREE_PLAN: CurrentPlan = {
  plan: "free",
  status: "inactive",
};

export async function getCurrentPlan(userId: string): Promise<CurrentPlan> {
  const supabase = await createClient();
  const { data, error } = await supabase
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

export async function isProUser(userId: string): Promise<boolean> {
  const currentPlan = await getCurrentPlan(userId);
  return currentPlan.plan === "pro" && currentPlan.status === "active";
}
