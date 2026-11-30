import { getStateBySlug } from "@/config/states";
import type { JobNotification } from "@/data/jobs";

/**
 * The name a list row shows before its title (the "badge"): the body's short code, else a short readable name.
 * 30 Nov critique: the agent's reading sometimes coins a code the body never uses ("GAP" for Government of
 * Andhra Pradesh, "SED" for its School Education Department), and our own fallback joined two words
 * ("Superintendent Police", "University Kerala"); those now give a readable name ("School Education Dept, AP",
 * "SP Narayanpur"). Real codes (KPSC, KEA, AIIMS, BHEL) are kept exactly as before.
 */

const SMALL_WORDS = new Set(["of", "the", "and", "for", "in", "&", "at", "to", "office"]);
const KEEP_WORDS = new Set(["District Court", "High Court"]);
const RESERVED_CODES: Record<string, { name: RegExp; suffix: string }> = {
  UPSC: { name: /union public service/i, suffix: "PSC" },
  SSC: { name: /^staff selection commission/i, suffix: "SSC" },
};
// a name that opens with an office of government, not a body's own name: initials of it are not a code anyone uses
const GENERIC_START = /^(the\s+)?(office of (the\s+)?|government of|govt\.? of|department of|dept\.? of|ministry of|directorate of|school education|health department|health and family|education department)/i;
const SP = /superintendent of police|police superintendent/i;
// codes people use although the notice does not print them and the name opens with an office of government
const KNOWN = new Set(["DMER", "CSBC"]);

/** The notice gives this code itself: "(KEA)", "(MAHAGENCO)", or as a word of the name ("BEML Limited", "CSIR-NAL"). */
function printed(code: string, org: string): boolean {
  if (!/^[A-Z0-9&.-]{2,12}$/.test(code)) return false;
  const esc = code.replace(/[.&-]/g, (c) => `\\${c}`);
  return new RegExp(`(^|[\\s(,/-])${esc}([\\s),/-]|$)`).test(org);
}

const shortWords = (s: string) => s
  // "Principal District and Sessions Court" is the district court, as the other court rows say
  .replace(/\b(?:principal\s+|prl\.?\s+)?district\s*(?:and|&)\s*sessions?\s+court\b/gi, "District Court")
  .replace(/^principal district court$/i, "District Court")
  .replace(/\bDepartment\b/g, "Dept").replace(/\bGovernment\b/g, "Govt").replace(/\bDirectorate\b/g, "Dte")
  .replace(/\s{2,}/g, " ").trim();

/**
 * A readable short name for a body without a known code: "SP Narayanpur", "School Education Dept, AP",
 * "University of Kerala", "Dept of Revenue". About 30 characters at most.
 */
export function readableBody(org: string, stateSlug?: string): string {
  const name = org.split("(")[0].replace(/\s+/g, " ").trim().replace(/,\s*$/, "")
    .replace(/\s+[–—-]\s+(recruitment|careers?|notifications?)\b.*$/i, "").replace(/\s+(recruitment|careers)$/i, "");
  const parts = name.split(",").map((p) => p.trim()).filter(Boolean);
  const st = stateSlug ? getStateBySlug(stateSlug) : undefined;
  const stateOf = (p: string) => p.replace(/^(the\s+)?(state of|government of|govt\.? of)\s+/i, "").trim().toLowerCase();
  const isState = (p: string) => !!st && stateOf(p) === st.name.toLowerCase();
  // the district police chief: "Office of the Superintendent of Police, Narayanpur" -> "SP Narayanpur"
  if (SP.test(org)) {
    const after = org.split(SP)[1] || "";
    const place = after.replace(/^[\s,]+/, "").split(/[,(]/)[0].replace(/^district\s+/i, "").trim();
    if (place && !isState(place) && place.length <= 22) return `SP ${place}`;
  }
  // a department or school of a university is listed as the university ("University of Hyderabad")
  const uni = org.match(/\bUniversity of [A-Z][\w.]*(?:\s+[A-Z][\w.]*)?/)?.[0];
  if (uni && uni.length <= 32) return uni;
  // "District Legal Services Authority, Vidisha" -> "DLSA Vidisha"
  const dlsa = name.match(/^district legal services? authority\s*,\s*([^,]+)/i);
  if (dlsa && dlsa[1].trim().length <= 18) return `DLSA ${dlsa[1].trim()}`;
  // a district judge's office is the district court, as the other court rows say: "Patna District Court"
  if (/district\s*(and|&)\s*sessions?\s+judge|\bdistrict judge\b/i.test(name) && parts[1]) {
    const place = parts[1].replace(/\s+at\s+.*$/i, "").replace(/^district\s+/i, "").trim();
    if (place && place.length <= 18) return `${place} District Court`;
  }
  const govOfState = parts.some((p) => /^(government|govt\.?) of\b/i.test(p) && isState(p));
  // "Govt. of NCT of Delhi, Ambedkar Nagar Hospital": the government is not the name when a part after it is
  const own = parts.filter((p) => !/^(the\s+)?(government|govt\.?) of\b/i.test(p));
  const rest = (own.length ? own : parts).filter((p) => !isState(p));
  let first = shortWords((rest[0] || name).replace(/^(the\s+)?office of (the\s+)?/i, "").replace(/^the\s+/i, "").trim());
  const place = (rest[1] || "").replace(/\s+at\s+.*$/i, "").replace(/^district\s+/i, "").trim();
  // a court named only by its kind takes its place: "The District Court, Alappuzha" -> "Alappuzha District Court"
  if (/^(district|civil|sessions|city civil) court$/i.test(first) && place && place.length <= 18) return `${place} ${first}`;
  // one generic word ("Police (Motor Transport Wing) Department, Kerala"): the state's name before it
  const word = first.split(" ")[0];
  if (st && first.split(" ").length === 1 && /^(police|fire|forest|education|transport)$/i.test(word)) {
    return `${st.name} ${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`;
  }
  first = shortWords(first.charAt(0).toUpperCase() + first.slice(1));
  // a kind of institution that many places have: "Govt Medical College, Gondia"
  if (/^(govt\.?\s+)?(medical college|hospital|district hospital|polytechnic|iti|engineering college)$/i.test(first) && place
      && `${first}, ${place}`.length <= 32) return `${first}, ${place}`;
  const stName = st ? (st.name.length <= 10 ? st.name : st.code) : "";
  const withState = govOfState && stName && !first.toLowerCase().includes(st!.name.toLowerCase()) ? `${first}, ${stName}` : first;
  if (withState.length <= 32) return withState;
  if (first.length <= 32) return first;
  const cut = first.slice(0, 30);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 12)).replace(/[\s,;:–-]+$/, "") + "…";
}

const initialsOf = (name: string) => name.replace(/[,.&]/g, " ").split(/\s+/)
  .filter((w) => w && !SMALL_WORDS.has(w.toLowerCase())).map((w) => w[0].toUpperCase()).join("");

/**
 * A stored code nobody uses (30 Nov re-critique), and what to show instead: the real initials ("BELG" ->
 * "BEL", "SSCH" -> "SSC": a place or unit letter added), or null for a readable name: a place used as the code
 * (KERALA, THANE, VIDISHA), a university's or a court office's coined code (UOHYD, UKDG, DSJM, AHCR).
 * Returns the code itself when it stays.
 */
function plainCode(code: string, org: string): string | null {
  if (!code || KNOWN.has(code) || printed(code, org)) return code;
  const main = org.split("(")[0].split(",")[0].split(/\s+[–—-]\s+/)[0].trim();
  if (/^[A-Z]{4,}$/.test(code) && new RegExp(`\\b${code}\\b`, "i").test(org)) return null;
  if (/^university of\b/i.test(main) || (/\buniversity of\b/i.test(org) && code.startsWith("U"))) return null;
  // two letters for a university ("PU": Pondicherry, Panjab...) say nothing; its name does (1 Dec critique)
  if (/^[A-Z]{2}$/.test(code) && /\buniversity\b/i.test(main)) return null;
  if (/\b(court|judges?|judgeship)\b/i.test(org) && !/^[A-Z]{1,3}HC$/.test(code)) return null;
  const real = initialsOf(main);
  if (real.length >= 3 && code.length > real.length && code.startsWith(real)) {
    return /^(government|govt)\b/i.test(main) ? null : real;
  }
  return code;
}

function storedOrInitials(job: JobNotification): string {
  const stored = (job.orgShortCode || "").trim();
  const org = job.organization || "";
  // "District Court" / "High Court" alone: the court's place, when the name gives it
  if (KEEP_WORDS.has(stored)) {
    const named = org ? readableBody(org, job.stateSlug) : "";
    return named && named !== stored && !named.endsWith("…") && /court/i.test(named) ? named : stored;
  }
  const plain = plainCode(stored, org);
  if (plain === null) return org ? readableBody(org, job.stateSlug) : stored;
  const code = plain;
  // a bare state code ("UP") is not a body: build the body's initials (UPPSC)
  const stateCodeOnly = /^[A-Z]{2}$/.test(code) && org.split(/\s+/).length > 2;
  const looksRight = /^[A-Z][A-Z0-9&.-]{1,6}$/.test(code);
  const statedInName = /^[A-Z0-9&.-]+$/.test(code) && org.includes(`(${code})`);
  // a code coined from an office of government ("GAP", "SED"): nobody searches it
  const coined = looksRight && !KNOWN.has(code) && !printed(code, org) && GENERIC_START.test(org.trim());
  if (code && !stateCodeOnly && !coined && (looksRight || statedInName)) return code;
  if (coined || SP.test(org)) return readableBody(org, job.stateSlug);
  // the name in brackets when it is the body itself ("Office of the DGP, Nagaland (Nagaland Police)")
  const bracket = org.match(/\(([^)]+)\)/)?.[1] || "";
  const base = /police|commission|board|court/i.test(bracket) && !/court/i.test(org.split("(")[0])
    ? bracket : org.split("(")[0].split(",")[0];
  const words = base.replace(/[,.]/g, " ").split(/\s+/).filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()));
  const initials = words.map((w) => w[0].toUpperCase()).join("");
  if (initials.length >= 3 && initials.length <= 6) return initials;
  // two words ("Kerala Police") read as they are; others ("University of Kerala") get a readable name
  if (initials.length === 2 && words.length === 2 && !GENERIC_START.test(base) && !/^(university|ministry|department|government)$/i.test(words[0])) {
    return words.join(" ");
  }
  return org ? readableBody(org, job.stateSlug) : code || initials.slice(0, 6);
}

/** The badge before a row's title: the code when people know it, else a readable short name. */
export function bodyCode(job: JobNotification): string {
  const code = storedOrInitials(job);
  // a central body's code on a state body (UP Public Service Commission -> UPSC): state code + rest (UPPSC)
  const reserved = RESERVED_CODES[code];
  const st = !job.isCentral ? getStateBySlug(job.stateSlug)?.code : null;
  return reserved && !reserved.name.test(job.organization || "") && st ? `${st}${reserved.suffix}` : code;
}

/**
 * One badge, one body: when a code stands for bodies in different states (KPSC is Karnataka's and Kerala's),
 * the state's name follows it: "KPSC · Kerala" ("KPSC · KL" read like a post code, 30 Nov critique). The code
 * stays first: search titles and board pages take the part before " · " (people search "KPSC").
 */
export function distinctCodes(jobs: JobNotification[]): JobNotification[] {
  const states = new Map<string, Set<string>>();
  for (const j of jobs) {
    if (j.isCentral) continue;
    if (!states.has(j.orgShortCode)) states.set(j.orgShortCode, new Set());
    states.get(j.orgShortCode)!.add(j.stateSlug);
  }
  return jobs.map((j) => {
    // readable names ("High Court of Kerala") already say where; only codes get the state
    const many = (states.get(j.orgShortCode)?.size || 0) > 1 && /^[A-Z0-9&.-]+$/.test(j.orgShortCode);
    const st = !j.isCentral ? getStateBySlug(j.stateSlug) : undefined;
    return many && st ? { ...j, orgShortCode: `${j.orgShortCode} · ${st.name}` } : j;
  });
}
