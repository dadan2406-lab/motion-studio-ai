import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function getRequestUser() {
  let supabase: Awaited<ReturnType<typeof createClient>>;

  try {
    supabase = await createClient();
  } catch (error) {
    return { kind: "error" as const, error };
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error && !isAuthSessionMissingError(error)) {
      return { kind: "error" as const, error };
    }

    if (!user) {
      return { kind: "unauthenticated" as const };
    }

    return { kind: "authenticated" as const, supabase, user };
  } catch (error) {
    return { kind: "error" as const, error };
  }
}
