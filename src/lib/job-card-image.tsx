import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { getStateBySlug } from "@/config/states";
import { JobNotification, isJobApplicationClosed } from "@/data/jobs";
import { getJobPage } from "@/lib/jobs-store";
import { formatDate } from "@/lib/utils";
import { rowTitle } from "@/components/jobs/JobListCard";
import { cardQualification } from "@/lib/card-qualification";

// A job page's preview picture (Google results, WhatsApp and Telegram link previews): drawn from the
// notice's own facts, made once per page on first request and then cached. No logos or emblems.
export const CARD_SIZE = { width: 1200, height: 630 };

const NAVY = "#14286b";
const SAFFRON = "#ef7a1a";
const GREEN = "#1f9a4a";
const CREAM = "#fbf8ee";

type CardFont = { name: string; data: Buffer; weight: 600 | 700 | 800; style: "normal" };

// The card's fonts are kept in the site (3 Dec): fetching them from Google Fonts took 6 calls per picture,
// and the first WhatsApp share of a new job waited for them. Read once per server, then reused.
let fontsLoaded: Promise<CardFont[]> | null = null;
export function cardFonts(): Promise<CardFont[]> {
  const dir = join(process.cwd(), "src", "assets", "fonts");
  const one = async (file: string, name: string, weight: CardFont["weight"]) => {
    try {
      return { name, data: await readFile(join(dir, file)), weight, style: "normal" as const };
    } catch {
      return null;                                     // the card still draws, in the default font
    }
  };
  fontsLoaded ??= Promise.all([
    one("BarlowSemiCondensed-SemiBold.ttf", "Barlow", 600),
    one("BarlowSemiCondensed-ExtraBold.ttf", "Barlow", 800),
    one("SourceSerif4-Bold.ttf", "Serif", 700),
  ]).then((f) => f.filter(Boolean) as CardFont[]);
  return fontsLoaded;
}

/** The drawn card as a JPEG (3 Dec, owner's choice): about half the PNG's size, shown by every app. */
export async function asJpeg(card: ImageResponse): Promise<Response> {
  const png = Buffer.from(await card.arrayBuffer());
  const jpeg = await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg" } });
}

function clip(t: string, n: number): string {
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

// "General merit" is Karnataka's name for it (KEA Motor Vehicle Inspector, 30 Dec: no age box)
const GENERAL = /^(|general|gen|ur|unreserved|gm|open|oc|others?|general\s*\/\s*others|general\s*merit(\s*\(gm\))?|general\s*category|open\s*(category|competition))$/i;

/** The age limit as printed, for the card: one limit for all ("18–35 years"), else the general category's
 *  ("18–35 (General)"), else null. Only the notice's own limits (ageLimits), never minAge/maxAge. */
export function cardAge(job: JobNotification): string | null {
  const limits = job.ageLimits || [];
  if (!limits.length) return null;
  const say = (l: { min: number; max: number }) => (l.min ? `${l.min}–${l.max}` : `Up to ${l.max}`);
  const all = new Set(limits.map(say));
  if (all.size === 1) return `${[...all][0]} years`;
  const general = new Set(limits.filter((l) => GENERAL.test(l.category.trim())).map(say));
  if (general.size === 1) return `${[...general][0]} (General)`;
  return null;
}

// a printed place of posting the card can show as it is: a short place name in English letters, not a sentence
const SENTENCE = /\b(shall|may|will|must|selected|candidates?|upon|appointment|accept|belongs?|decided|any of these|requirement|transferable|section|liable|arises)\b/i;

/** Where the job is (3 Dec, owner's choice): the notice's printed place of posting when it is a short place
 *  name, else as the job page says it: "All India" for central jobs, the district and state for state jobs. */
export function cardLocation(job: JobNotification): string {
  const printed = (job.details?.facts?.postingPlace?.value || "")
    .replace(/^\s*place of posting\s*[:–-]\s*/i, "")        // "Place of Posting – KGF"
    .replace(/\s*\([^()]*(\([^()]*\))?[^()]*\)/g, "")       // "(2 Vacancy)", "(Consultant (Physician))"
    .replace(/\s+/g, " ").trim().replace(/\.$/, "");
  if (printed && printed.length <= 64 && /^[\x20-\x7E–’]+$/.test(printed) && !SENTENCE.test(printed)) {
    return printed.charAt(0).toUpperCase() + printed.slice(1);
  }
  if (job.isCentral || job.stateSlug === "central") return "All India";
  return [job.districtName, getStateBySlug(job.stateSlug)?.name].filter(Boolean).join(", ") || "State government";
}

function Pin() {
  return (
    <svg width="22" height="28" viewBox="0 0 22 28" style={{ marginRight: 10 }}>
      <path d="M11 0C4.9 0 0 4.9 0 11c0 8.2 11 17 11 17s11-8.8 11-17C22 4.9 17.1 0 11 0z" fill={SAFFRON} />
      <circle cx="11" cy="11" r="4.2" fill="#ffffff" />
    </svg>
  );
}

function Fact({ label, value, accent, wide }: { label: string; value: string; accent?: string; wide?: boolean }) {
  // two lines at most: longer values in smaller type (a degree list, "10th · 12th · Graduate")
  const room = wide ? 2 : 1;
  const size = value.length > 34 * room ? 26 : value.length > 26 * room ? 30 : value.length > 16 * room ? 36 : 44;
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: wide ? 2 : 1, minWidth: 0,
                  background: "#ffffff", border: "2px solid #e4e9f7", borderRadius: 14, padding: "12px 24px", margin: 8 }}>
      <span style={{ fontSize: 22, fontWeight: 600, color: "#6b7390", letterSpacing: 1.5 }}>{label.toUpperCase()}</span>
      <span style={{ fontSize: size, fontWeight: 800, lineHeight: 1.08, color: accent || NAVY, maxHeight: size * 2.3, overflow: "hidden" }}>{value}</span>
    </div>
  );
}

export async function jobCardImage(slug: string): Promise<Response> {
  const job: JobNotification | undefined = (await getJobPage(slug)).job ?? undefined;
  const code = job ? job.orgShortCode.split("·")[0].trim() : "";
  const place = job ? (job.isCentral ? "Central" : getStateBySlug(job.stateSlug)?.name || "") : "";
  const post = job ? clip(rowTitle(job), 90) : "Government job notification";
  const org = job ? clip(job.organization, 70) : "";
  const posts = job?.totalVacancies ? job.totalVacancies.toLocaleString("en-IN") : "See notice";
  const closed = job ? isJobApplicationClosed(job) : false;
  const lastLabel = job?.isWalkIn ? "Walk-in interview" : closed ? "Applications closed" : "Last date to apply";
  const last = job?.applicationEndDate ? formatDate(job.applicationEndDate) : "See notice";
  const age = job ? cardAge(job) : null;
  // the box is twice as wide when there is no age beside it
  const qual = job ? cardQualification(job, age ? 34 : 64) : null;
  const who = qual?.value ?? null;
  const where = job ? cardLocation(job) : "";

  const fonts = await cardFonts();

  // 1200x630 (3 Dec, owner's choice: WhatsApp's large preview): the job on top, then the facts as a grid;
  // a fact the notice does not give is left off, never guessed
  return asJpeg(new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CREAM, fontFamily: "Barlow", color: NAVY }}>
        <div style={{ display: "flex", height: 12 }}>
          <div style={{ flex: 1, background: SAFFRON }} />
          <div style={{ flex: 1, background: "#ffffff" }} />
          <div style={{ flex: 1, background: GREEN }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "26px 56px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 28, fontWeight: 800 }}>
            <span>INDIA&nbsp;</span>
            <span style={{ color: SAFFRON }}>JOB</span>
            <span>&nbsp;NOTICE</span>
            {(code || place) && <span style={{ color: "#9aa1b8", margin: "0 14px", fontWeight: 600 }}>|</span>}
            {code && (
              <span style={{ background: "#e4e9f7", color: NAVY, padding: "1px 12px", borderRadius: 6, marginRight: 12 }}>{code}</span>
            )}
            <span style={{ fontWeight: 600, color: "#4a5578" }}>{place}</span>
          </div>
          {/* the post in up to two lines: longer names in smaller type */}
          <div style={{ display: "flex", marginTop: 14, fontFamily: "Serif", fontWeight: 700, fontSize: post.length > 60 ? 44 : post.length > 38 ? 50 : 58, lineHeight: 1.12, color: "#101828", maxHeight: 132, overflow: "hidden" }}>
            {post}
          </div>
          {org && <div style={{ display: "flex", marginTop: 8, fontSize: 28, fontWeight: 600, color: "#4a5578" }}>{org}</div>}
          {where && (
            <div style={{ display: "flex", alignItems: "center", marginTop: 8, fontSize: 28, fontWeight: 600, color: NAVY }}>
              <Pin />
              <span>{where}</span>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "flex-end", margin: "12px -8px 0" }}>
            <div style={{ display: "flex", flex: 1, maxHeight: 130 }}>
              <Fact label="Posts" value={posts} />
              <Fact label={lastLabel} value={last} accent={closed ? "#4a5578" : "#c2410c"} />
            </div>
            {(who || age) && (
              <div style={{ display: "flex", flex: 1, maxHeight: 130 }}>
                {who && <Fact label={qual?.byPost ? "Qualification (by post)" : "Who can apply"} value={who} wide={!age} />}
                {age && <Fact label="Age limit" value={age} wide={!who} />}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 60, background: NAVY, color: "#ffffff", padding: "0 56px", fontSize: 26, fontWeight: 600 }}>
          <span>Read from the official notification</span>
          <span>www.indiajobnotice.com</span>
        </div>
      </div>
    ),
    { ...CARD_SIZE, fonts: fonts.length ? fonts : undefined },
  ));
}
