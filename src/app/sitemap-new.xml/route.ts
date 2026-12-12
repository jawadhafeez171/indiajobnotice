import { getJobCanonicalPath, istDate, todayIST } from "@/data/jobs";
import { getAllJobsFresh } from "@/lib/jobs-store";
import { jobInSitemap } from "@/lib/index-rules";

// Job pages published in the last 7 days only, newest first (12 Dec): a short list Google can re-read often, apart from
// the full sitemap. Of 45 job pages sampled on 7 Dec, 27 were unknown to Google: new pages were not being found.
// Made on every request from the current job list, like sitemap.xml.
export const dynamic = "force-dynamic";

const DAYS = 7;
const BASE = "https://www.indiajobnotice.com";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const jobs = await getAllJobsFresh();
  const today = todayIST();
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - DAYS * 86400000).toISOString().slice(0, 10);
  const rows = jobs
    .map((job) => ({ job, day: istDate(job.publishedAt) || "" }))
    .filter(({ job, day }) => day && day >= from && day <= today && jobInSitemap(job, today))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  const body = rows.map(({ job, day }) => {
    const changed = istDate(job.modifiedAt);
    const mod = changed && changed > day && changed <= today ? changed : day;
    return `<url><loc>${esc(BASE + getJobCanonicalPath(job))}</loc><lastmod>${mod}</lastmod></url>`;
  }).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=900" } });
}
