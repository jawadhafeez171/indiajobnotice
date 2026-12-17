import "server-only";
import postgres from "postgres";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { gunzipSync } from "node:zlib";
import { signedR2Url } from "@/lib/r2-link";
import { bodyCode, distinctCodes } from "@/lib/body-code";
import { computeJobStatus, JobNotification, ofThisRecruitment, stageSummary } from "@/data/jobs";
import { forList } from "@/lib/list-jobs";

// Notices published by the notice agent (indiajobnotice-agent, stage 4) live in the Supabase table
// `notices`; `data` holds the job in the JobNotification shape. JOBS_DATABASE_URL is a read-only
// role that can see published rows only (row level security), through the Supabase pooler.
let sql: postgres.Sql | null = null;

function db(): postgres.Sql | null {
  const url = process.env.JOBS_DATABASE_URL;
  if (!url) return null;
  // transaction-mode pooler: no prepared statements
  sql ??= postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 15 });
  return sql;
}

// Localhost reads a saved copy, so testing does not use the live database's data allowance. The first
// load makes it; `npm run jobs:refresh` deletes it and the next load fetches a fresh one.
const SNAPSHOT = ".local/jobs-snapshot.json";

async function readSnapshot(): Promise<JobNotification[] | null> {
  const { readFile } = await import("node:fs/promises");
  try {
    return JSON.parse(await readFile(SNAPSHOT, "utf8")) as JobNotification[];
  } catch {
    return null;
  }
}

async function saveSnapshot(jobs: JobNotification[]): Promise<void> {
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(".local", { recursive: true });
  await writeFile(SNAPSHOT, JSON.stringify(jobs));
}

const dev = process.env.NODE_ENV === "development";
// a production build on this PC (JOBS_LOCAL_SNAPSHOT=1 next build): every page from .local/jobs-snapshot.json, not
// the database (9 Dec: each state page loaded the whole 5 MB list from Supabase and the pooler dropped the build)
const localSnapshot = process.env.JOBS_LOCAL_SNAPSHOT === "1";

// The agent writes every published notice to R2 (private) on each change, gzipped: loading that instead of the
// database keeps the site off Supabase's egress allowance (9 Nov: ~280 full loads a day, ~1.2 MB each).
const R2_SNAPSHOT = "site/jobs.json.gz";

async function loadFromR2(): Promise<JobNotification[] | null> {
  const url = signedR2Url(R2_SNAPSHOT, false);
  if (!url) return null;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const jobs = JSON.parse(gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8"));
    return Array.isArray(jobs) && jobs.length ? (jobs as JobNotification[]) : null;
  } catch (err) {
    console.warn("jobs snapshot from R2 failed, reading the database:", err);
    return null;
  }
}

async function loadJobs(): Promise<JobNotification[]> {
  if (dev || localSnapshot) {
    const saved = await readSnapshot();
    if (saved) return saved;
  } else {
    const stored = await loadFromR2();
    if (stored) return stored;
  }
  const conn = db();
  if (!conn) {
    console.warn("JOBS_DATABASE_URL is not set: no jobs to show");
    return [];
  }
  const rows = await conn<{ data: string; at: string | null; changed: string | null; source: string | null }[]>`
    select n.data, coalesce(n.published_at, n.created_at)::text as at, n.site_changed_at::text as changed, s.slug as source
    from notices n left join site_sources s on s.id = n.source_id where n.status = 'published'
    order by coalesce(n.published_at, n.created_at) desc`;
  const jobs = rows.map((r) => ({ ...(JSON.parse(r.data) as JobNotification), publishedAt: r.at || undefined,
    ...(r.changed ? { modifiedAt: r.changed } : {}), ...(r.source ? { source: r.source } : {}) }));
  if (dev) await saveSnapshot(jobs);
  return jobs;
}

// Cached for a day and refreshed at once after every agent run and approval (POST /api/revalidate, tag
// "jobs"). Each load is the whole list, so this is what the site's database use comes down to. Statuses
// and days left are worked out below on every request, so they stay right however old the copy is.
const cachedJobs = dev ? loadJobs : unstable_cache(loadJobs, ["published-jobs"], { tags: ["jobs"], revalidate: 86400 });

// Job pages (and district pages) must not be rebuilt on every refresh: ~800 of them at ~190 KB each used up
// Vercel's free 200K ISR writes (9 Nov). They read their own job under the tag "job:<slug>", which the agent
// names only when that job changed (or was withdrawn), and the other jobs they show (related, open elsewhere)
// from a copy renewed once a day.
// 17 Dec: the whole list (~3.7 MB) was over the data cache's 2 MB limit for one item, so it was never kept and every
// job page build read it again from storage (3-7 s; WhatsApp's link preview gave up and showed no card). The copy is
// now trimmed as lists trim it (forList: the job page shows other jobs only as cards and links) and kept in parts
// of at most DAILY_PART jobs, each well under the limit; each part is renewed once a day.
const DAILY_PART = 300;          // ~0.8 MB a part on 17 Dec (400 jobs gave up to 1.0 MB)
const DAILY_PARTS = 11;         // room for 3,300 jobs; a list longer than that loses its oldest from the daily copy
const loadJobsOnce = cache(loadJobs);
const dailyPart = (i: number) => async () => (await loadJobsOnce()).slice(i * DAILY_PART, (i + 1) * DAILY_PART)
  // district pages place state-wide notices by their district quotas, which lists leave out
  .map((j) => ({ ...forList(j), ...(j.districtWiseVacancies ? { districtWiseVacancies: j.districtWiseVacancies } : {}) }));
const dailyParts = Array.from({ length: DAILY_PARTS }, (_, i) =>
  unstable_cache(dailyPart(i), ["published-jobs-daily-part", String(i)], { tags: ["jobs-daily"], revalidate: 86400 }));
const cachedJobsDaily = dev ? loadJobs : async () => (await Promise.all(dailyParts.map((p) => p()))).flat();

async function loadOne(slug: string): Promise<JobNotification | null> {
  if (dev || localSnapshot) return (await loadJobs()).find((j) => j.slug.toLowerCase() === slug.toLowerCase()) || null;
  const conn = db();
  if (!conn) return null;
  const rows = await conn<{ data: string; at: string | null; changed: string | null; source: string | null }[]>`
    select n.data, coalesce(n.published_at, n.created_at)::text as at, n.site_changed_at::text as changed, s.slug as source
    from notices n left join site_sources s on s.id = n.source_id
    where n.status = 'published' and lower(n.slug) = lower(${slug}) limit 1`;
  const r = rows[0];
  return r ? { ...(JSON.parse(r.data) as JobNotification), publishedAt: r.at || undefined,
    ...(r.changed ? { modifiedAt: r.changed } : {}), ...(r.source ? { source: r.source } : {}) } : null;
}

const cachedJob = (slug: string) => dev ? loadOne(slug)
  : unstable_cache(() => loadOne(slug), ["published-job", slug.toLowerCase()], { tags: [`job:${slug.toLowerCase()}`], revalidate: 86400 })();

// The badge before each title (code or readable name) and the state after codes shared across states:
// src/lib/body-code.ts (30 Nov critique).

export async function getAllJobs(): Promise<JobNotification[]> {
  return prepare(await cachedJobs());
}

/**
 * Every published job, read now (R2 copy, else the database), past every cache: for the sitemap. On Vercel it kept
 * the list of its 25 Nov build for days while the pages moved on (27 Nov: 182 jobs published since were missing,
 * and Google learnt of none of them); the list is ~3.7 MB, over the data cache's 2 MB item limit.
 */
export async function getAllJobsFresh(): Promise<JobNotification[]> {
  return prepare(await loadJobs());
}

/** Every published job as of the daily copy: for pages that need not change on every refresh (districts). */
export async function getAllJobsDaily(): Promise<JobNotification[]> {
  return prepare(await cachedJobsDaily());
}

/**
 * A job page's data: its own job, current (null when not published), and the other jobs from the daily copy,
 * with this job in its current form among them.
 */
export async function getJobPage(slug: string): Promise<{ job: JobNotification | null; allJobs: JobNotification[] }> {
  const own = await cachedJob(slug);
  if (!own) return { job: null, allJobs: [] };
  const others = (await cachedJobsDaily()).filter((j) => j.id !== own.id && j.slug !== own.slug);
  const allJobs = prepare([own, ...others]);
  return { job: allJobs.find((j) => j.id === own.id) || null, allJobs };
}

function prepare(jobs: JobNotification[]): JobNotification[] {
  const cleaned = jobs.map((stored) => {
    // a document the recruitment's dates rule out is not one of its stages (the agent checks too)
    const stages = stored.stages?.filter((s) => ofThisRecruitment(s, stored));
    const job = stages && stages.length !== stored.stages?.length
      ? { ...stored, stages, currentStage: stages.length ? stageSummary({ ...stored, stages }) || undefined : undefined }
      : stored;
    const code = bodyCode(job);
    // the stored short title starts with the stored code ("UPSC Uttarakhand..."): use the cleaned one
    const old = (job.orgShortCode || "").trim();
    const shortTitle = old && code !== old && job.shortTitle?.startsWith(old + " ")
      ? code + job.shortTitle.slice(old.length) : job.shortTitle;
    return { ...job, orgShortCode: code, shortTitle, status: computeJobStatus(job) };
  });
  return distinctCodes(cleaned);
}

// When each state's official sites were last checked by the agent (view site_state_checks: one row per state,
// readable by the site's role, 21 Nov). Cached with the job list and refreshed with it after each agent run, so
// it adds no page rebuilds of its own.
const stateKey = (name: string) => name.toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/&/g, "and").replace(/[^a-z]/g, "");

async function loadStateChecks(): Promise<Record<string, string>> {
  const conn = db();
  if (!conn) return {};
  try {
    const rows = await conn<{ state: string; at: string | null }[]>`
      select state, last_checked::text as at from site_state_checks`;
    return Object.fromEntries(rows.filter((r) => r.at).map((r) => [stateKey(r.state), r.at as string]));
  } catch (err) {
    console.warn("state check times not read:", err);
    return {};
  }
}

const cachedStateChecks = dev ? loadStateChecks : unstable_cache(loadStateChecks, ["state-checks"], { tags: ["jobs"], revalidate: 86400 });

/** When the agent last checked this state's official sites successfully (ISO), or null when not known. */
export async function getStateCheckedAt(stateName: string): Promise<string | null> {
  return (await cachedStateChecks())[stateKey(stateName)] || null;
}

// When each of the agent's sources was last read successfully (view site_sources), for board pages; cached with
// the job list like the state times.
async function loadSourceChecks(): Promise<Record<string, string>> {
  const conn = db();
  if (!conn) return {};
  try {
    const rows = await conn<{ slug: string; at: string | null }[]>`
      select slug, last_checked::text as at from site_sources where last_checked is not null`;
    return Object.fromEntries(rows.map((r) => [r.slug, r.at as string]));
  } catch (err) {
    console.warn("source check times not read:", err);
    return {};
  }
}

const cachedSourceChecks = dev ? loadSourceChecks : unstable_cache(loadSourceChecks, ["source-checks"], { tags: ["jobs"], revalidate: 86400 });

/** The latest successful check among these sources (ISO), or null. */
export async function getSourcesCheckedAt(sources: string[]): Promise<string | null> {
  const all = await cachedSourceChecks();
  return sources.map((s) => all[s]).filter(Boolean).sort().pop() || null;
}

/** The agent's latest successful check of any state's official sites (ISO), or null: the site-wide "last checked". */
export async function getLastCheckedAt(): Promise<string | null> {
  return Object.values(await cachedStateChecks()).sort().pop() || null;
}
