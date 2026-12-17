import { getLastCheckedAt } from "@/lib/jobs-store";

// When the agent last checked the official sites, for the footer (17 Dec). The footer loads it in the browser:
// read on the server, it tied every page to the tag "jobs", so each agent refresh threw away every job page and
// the next visitor (often WhatsApp making a link preview, which gives up after a few seconds) waited 3-7 s.
// Built from the same cached data (tag "jobs"), so each agent refresh renews this answer alone.
export const revalidate = 86400;

export async function GET() {
  const at = await getLastCheckedAt();
  // Postgres's own format ("2026-12-17 06:11:46.8+00") is not read by every browser (Safari): send ISO
  const time = at ? new Date(at) : null;
  return Response.json({ checked: time && !Number.isNaN(time.getTime()) ? time.toISOString() : null });
}
