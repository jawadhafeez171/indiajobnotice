import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/admin";
import { Navbar } from "@/components/common/Navbar";

// Admin (8 Dec 2026): only for the accounts in ADMIN_EMAILS; never indexed. Each page checks again (layouts are
// not re-run on every navigation).
export const metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar currentStateSlug="central" compact />
      <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full space-y-8">{children}</main>
    </div>
  );
}
