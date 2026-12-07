import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { SignInForm } from "@/components/account/SignInForm";

// Sign in (8 Dec 2026, owner's choice): optional; it keeps saved jobs on every device. Google, or a 6-digit code
// by email. Not for search.
export const metadata = {
  title: "Sign in",
  description: "Sign in to India Job Notice to keep your saved jobs on every device.",
  robots: { index: false, follow: false },
};

/** Only our own pages: "/x", never "//other.site" or a full address. */
function safeNext(v: string | string[] | undefined): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/account";
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.callbackUrl);
  if ((await auth())?.user) redirect(next);
  const error = typeof params.error === "string" ? params.error : undefined;
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar currentStateSlug="central" />
      <main id="main-content" className="max-w-md mx-auto px-4 sm:px-6 py-10 flex-1 w-full">
        <h1 className="font-serif text-3xl font-bold text-ink tracking-tight">Sign in</h1>
        <p className="mt-2 text-base text-ink-2 leading-relaxed">
          Your saved jobs then stay with you on every phone and computer. Everything else on the site works without signing in.
        </p>
        <SignInForm next={next} error={error} />
        <p className="mt-8 text-[13px] text-muted leading-relaxed">
          We keep only your email address, your name (from Google) and the jobs you save. You can delete your account at any
          time. See the <a href="/privacy-policy" className="text-navy underline">privacy policy</a>.
        </p>
      </main>
      <Footer />
    </div>
  );
}
