import { notFound } from "next/navigation";
import { auth } from "@/auth";

// Admin pages (8 Dec 2026, owner's choice): only the Google accounts listed in ADMIN_EMAILS (comma-separated).
// Anyone else, signed in or not, gets a plain 404, so the pages are not even known to exist.

export async function adminEmail(): Promise<string | null> {
  const email = (await auth())?.user?.email?.trim().toLowerCase();
  const allowed = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return email && allowed.includes(email) ? email : null;
}

export async function requireAdmin(): Promise<string> {
  const email = await adminEmail();
  if (!email) notFound();
  return email;
}

const IST = "Asia/Kolkata";

/** "08 Dec, 11:17" in India time */
export function whenIST(d: Date | string | null | undefined): string {
  if (!d) return "–";
  return new Date(d).toLocaleString("en-IN", { timeZone: IST, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

/** "08 Dec" for a YYYY-MM-DD day or a date */
export function dayLabel(d: Date | string): string {
  const date = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00+05:30`) : new Date(d);
  return date.toLocaleDateString("en-IN", { timeZone: IST, day: "2-digit", month: "short" });
}

/** today in India as YYYY-MM-DD */
export function todayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: IST });
}

export const usd = (n: number) => `$${n.toFixed(n < 10 ? 2 : 1)}`;
