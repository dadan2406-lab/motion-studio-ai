import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let supabase: ReturnType<typeof createServerClient<Database>>;

  try {
    const { url, anonKey } = getSupabaseConfig();
    supabase = createServerClient<Database>(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    });
  } catch (error) {
    console.error("Failed to initialize Supabase proxy:", error);
    return NextResponse.json(
      { error: "Layanan autentikasi server tidak tersedia." },
      { status: 500 },
    );
  }

  try {
    await supabase.auth.getClaims();
  } catch (error) {
    console.error("Failed to refresh Supabase proxy session:", error);
    return NextResponse.json(
      { error: "Sesi pengguna gagal diverifikasi." },
      { status: 500 },
    );
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|api/midtrans/webhook(?:/|$)).*)",
  ],
};
