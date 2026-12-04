import { Suspense } from "react";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080808] text-sm text-white/50">
          Memuat halaman login...
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
