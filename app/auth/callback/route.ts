import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const token = request.nextUrl.searchParams.get("token");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const otpToken = tokenHash || token;
  const type = request.nextUrl.searchParams.get("type");

  if (!code && (!otpToken || !type)) {
    return NextResponse.redirect(new URL("/login?error=callback", request.url));
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL("/login?error=callback", request.url));
    }

    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (otpToken && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: otpToken, type });
    if (error) {
      return NextResponse.redirect(new URL("/login?error=callback", request.url));
    }

    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.redirect(new URL("/login?error=callback", request.url));
}
