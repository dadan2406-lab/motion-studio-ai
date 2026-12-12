import { Suspense, type ReactNode } from "react";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main
          className="min-h-screen bg-black p-8 text-gray-400"
          role="status"
        >
          Memuat dashboard...
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
