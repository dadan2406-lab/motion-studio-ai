import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getMidtransSyncAdminEmails,
  isMidtransSyncAdmin,
} from "@/lib/midtrans-sync-admin";
import { createClient } from "@/lib/supabase/server";
import MidtransSyncForm from "./sync-form";

export const metadata: Metadata = {
  title: "Admin Midtrans | Motion Studio AI",
  description: "Verifikasi pembayaran Midtrans Sandbox.",
};

export default function MidtransAdminPage() {
  return (
    <Suspense
      fallback={
        <main
          className="min-h-screen bg-[#080808] px-6 py-24 text-white/60"
          role="status"
        >
          Memuat halaman admin...
        </main>
      }
    >
      <MidtransAdminContent />
    </Suspense>
  );
}

async function MidtransAdminContent() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    redirect("/login");
  }

  const adminEmails = getMidtransSyncAdminEmails();
  if (
    adminEmails.length === 0 ||
    !isMidtransSyncAdmin(user, adminEmails)
  ) {
    notFound();
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080808] px-6 pb-20 text-white">
      <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[440px] w-[440px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[110px]" />

      <nav className="relative mx-auto flex h-20 max-w-6xl items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="grid h-9 w-9 grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/5 p-2">
            <span className="rounded-sm bg-violet-400" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400/50" />
            <span className="rounded-sm bg-violet-400" />
          </div>
          <span className="text-sm font-semibold tracking-wide">
            Motion Studio AI
          </span>
        </Link>
        <Link
          href="/dashboard"
          className="rounded-full border border-white/10 px-4 py-2 text-sm text-white/70 transition hover:border-violet-400/40 hover:text-white"
        >
          Dashboard
        </Link>
      </nav>

      <section className="relative mx-auto max-w-2xl pt-14 sm:pt-20">
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-7 shadow-[0_0_60px_-30px_rgba(167,139,250,0.25)] sm:p-9">
          <span className="inline-flex rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300">
            Admin · Midtrans Sandbox
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
            Verifikasi pembayaran
          </h1>
          <p className="mt-3 text-sm leading-6 text-white/50">
            Status transaksi diambil langsung dari Midtrans. Paket hanya
            diperbarui setelah pembayaran terverifikasi.
          </p>

          <MidtransSyncForm />
        </div>
      </section>
    </main>
  );
}
