import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isProUser } from "@/lib/subscription";
import DashboardClient from "./dashboard-client";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (error) {
    console.error("Failed to verify dashboard session:", error);
    throw error;
  }

  let isPro: boolean | null = null;
  let subscriptionError: string | null = null;

  try {
    isPro = await isProUser(user.id, supabase);
  } catch (subscriptionQueryError) {
    console.error("Failed to load dashboard subscription:", subscriptionQueryError);
    subscriptionError =
      "Status paket tidak dapat diverifikasi. Pembuatan project dinonaktifkan sementara. Coba muat ulang.";
  }

  return (
    <DashboardClient
      userEmail={user.email ?? null}
      isPro={isPro}
      subscriptionError={subscriptionError}
    />
  );
}
