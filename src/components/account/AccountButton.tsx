"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, UserRound } from "lucide-react";
import { useAccount } from "@/lib/account";

// Sign in / your account (8 Dec 2026). The header's own buttons, so it is small: a square like the Instagram
// one when signed out, the user's initial when signed in. In the phone menu, a row like the others.

function initial(name: string | null, email: string | null) {
  return ((name || email || "?").trim()[0] || "?").toUpperCase();
}

function signInHref(path: string) {
  return path === "/signin" || path === "/account" ? "/signin" : `/signin?callbackUrl=${encodeURIComponent(path)}`;
}

export function AccountButton() {
  const account = useAccount();
  const path = usePathname() || "/";
  if (account.status === "in") {
    const { name, email } = account.user;
    return (
      <Link prefetch={false} href="/account" title={`Your account${email ? ` (${email})` : ""}`} aria-label="Your account"
        className="flex items-center justify-center w-10 min-h-[40px] rounded-lg border border-white/35 hover:bg-white/10 transition-colors">
        <span className="w-7 h-7 rounded-full bg-saffron-solid text-white text-sm font-bold flex items-center justify-center">
          {initial(name, email)}
        </span>
      </Link>
    );
  }
  return (
    <Link prefetch={false} href={signInHref(path)} title="Sign in to keep your saved jobs on every device" aria-label="Sign in"
      className="flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-white/35 text-white hover:bg-white/10 transition-colors whitespace-nowrap">
      <UserRound className="w-4 h-4" aria-hidden />
      <span>Sign in</span>
    </Link>
  );
}

export function AccountMenuRow({ onNavigate }: { onNavigate: () => void }) {
  const account = useAccount();
  const path = usePathname() || "/";
  const signedIn = account.status === "in";
  const label = signedIn ? "Your account" : "Sign in";
  const note = signedIn ? account.user.email : "Keep saved jobs on every device";
  // signed out: a filled button that stands out among the menu rows (owner, 8 Dec); signed in: a row like the others
  const look = signedIn
    ? { row: "px-1 min-h-[52px] text-ink hover:bg-subtle active:bg-subtle", icon: "text-navy", note: "text-muted", arrow: "text-faint" }
    : { row: "my-1 px-3 min-h-[56px] bg-navy-solid text-white shadow-xs hover:bg-navy-strong active:bg-navy-strong", icon: "text-white", note: "text-white/80", arrow: "text-white/80" };
  return (
    <Link prefetch={false} href={signedIn ? "/account" : signInHref(path)} onClick={onNavigate}
      className={`flex items-center gap-3 rounded-lg text-[15px] font-semibold ${look.row}`}>
      <UserRound className={`w-5 h-5 shrink-0 ${look.icon}`} aria-hidden />
      <span className="flex-1 min-w-0">
        <span className="block">{label}</span>
        {note && <span className={`block text-[12px] font-normal truncate ${look.note}`}>{note}</span>}
      </span>
      <ChevronRight className={`w-4 h-4 ${look.arrow}`} aria-hidden />
    </Link>
  );
}
