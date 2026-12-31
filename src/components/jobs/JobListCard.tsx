import React from "react";
import Link from "next/link";
import { JobNotification, JobStatus, ExamDateEntry, getJobCanonicalPath, formatAgeRange, daysUntil, stageSummary, stageEvent } from "@/data/jobs";
import { formatDateShort, getDaysRemaining, cn } from "@/lib/utils";
import { getStateBySlug } from "@/config/states";
import { hasJobType } from "@/lib/job-type";

/** Colour of the left stripe and the status word, one per stage. */
export const STATUS_STYLE: Record<JobStatus, { stripe: string; text: string; label: string }> = {
  APPLY_OPEN: { stripe: "bg-green-solid", text: "text-green", label: "Open" },
  LAST_DATE_NEAR: { stripe: "bg-saffron", text: "text-saffron", label: "Closing soon" },
  ADMIT_CARD_OUT: { stripe: "bg-navy", text: "text-navy", label: "Admit card" },
  RESULT_OUT: { stripe: "bg-purple", text: "text-purple", label: "Result" },
  UPCOMING: { stripe: "bg-faint", text: "text-navy", label: "Announced" },
  APPLICATIONS_CLOSED: { stripe: "bg-faint", text: "text-muted", label: "Closed" },
};

// Lowest level a qualification text asks for; specific degrees win over the generic level.
const SPECIFIC: [RegExp, string][] = [
  [/\bMBBS\b/i, "MBBS"],
  // abbreviations are case-sensitive: "be" / "ma" are ordinary words
  [/\bB\.\s?E\b|\bBE\b|\bB\.?\s?Tech/, "B.E./B.Tech"],
  [/\bLL\.?\s?B\b|law degree/i, "Law degree"],
  [/nursing|\bGNM\b|\bANM\b/i, "Nursing"],
];
export const LEVELS: [RegExp, string][] = [
  [/\b(8th|class\s*viii)\b/i, "8th"],
  [/\b(10th|matric|sslc|class\s*x)\b|secondary school/i, "10th"],
  [/\bITI\b/, "ITI"],
  [/\b(12th|intermediate|higher secondary|class\s*xii|10\s*\+\s*2)\b|\b(PUC|HSC)\b/i, "12th"],
  [/diploma/i, "Diploma"],
  [/graduat|bachelor|\bdegree\b|\bB\.\s?(A|Sc|Com)\b|\bB(Sc|Com)\b/i, "Graduate"],
  [/post.?graduat|master'?s|\bMBA\b|\bM\.\s?(A|Sc|Com|Tech)\b|\bM(Sc|Com|Tech)\b/i, "Postgraduate"],
  [/\bPh\.?\s?D\b/, "PhD"],
];
// "Master's degree", "post graduate degree": not a plain graduate requirement
const PG_PHRASE = /(post[\s-]?graduat\w*|\bPG\b|master'?s?)(\s+degree)?|\bM\.?\s?(A|Sc|Com|Tech|Phil)\b\.?(\s+degree)?|\bMBA\b|\bPh\.?\s?D\b(\s+degree)?/gi;

// A diploma that is enough instead of the engineering degree: "B.E./B.Tech or Diploma", "three-year diploma, or
// BE/BTech" (Chhattisgarh Sub Engineer, 21 Dec: the page said B.E./B.Tech). Not "B.Tech with a diploma in fire
// safety", and not a PG diploma.
const BE = String.raw`(?:B\.\s?E\b|BE\b|B\.?\s?Tech)`;
const DIPLOMA_OR_BE = [
  new RegExp(String.raw`${BE}[^;]*?;?\s*(?:\bor\s+(?:(?!and\b|with\b|or\b)[\w.'’-]+\s+){0,4}|/\s*)diploma\b`, "i"),
  new RegExp(String.raw`\bdiploma\b[^;]*?(?:\bor\s+(?:an?\s+)?|/\s*)${BE}`, "i"),
];
export function diplomaOrBE(text: string): boolean {
  // the short form is case-sensitive ("be" is a word), so it is looked for first
  if (!/\bB\.\s?E\b|\bBE\b|\bB\.?\s?Tech/.test(text)) return false;
  const t = text.replace(/\b(?:pg|post[\s-]?graduate)\s+diploma\b/gi, " ");
  return DIPLOMA_OR_BE.some((re) => re.test(t));
}

export function levelOf(text: string): string | null {
  // "PG Degree/DNB or Diploma … after MBBS", "PG Diploma", "MD/MS/DNB": a postgraduate requirement, before the
  // MBBS and diploma rules (1 Dec critique: Senior Resident posts read "Diploma")
  const medical = /mbbs|\bbds\b|speciali?ty|\bdnb\b|medical council/i.test(text);
  if ((medical && /\b(?:pg|post[\s-]?graduat\w*)\s+(?:degree\b|diploma\b)/i.test(text)) || /\b(?:MD|DNB|MCh|DM)\b/.test(text)) {
    return "Postgraduate";
  }
  if (diplomaOrBE(text)) return "Diploma";
  for (const [re, label] of SPECIFIC) if (re.test(text)) return label;
  // the intermediate of CA / CMA / CS is a professional stage, not Class 12 (KCOMMF Accounts Officer: "PG Degree in
  // Commerce / MBA Finance, or pass in intermediate examination of ACA/AICWA"): named beside the level it is offered with
  const inter = proInter(text);
  if (inter) {
    const others = text.replace(PRO_INTER, " ");          // "intermediate of ICAI or ICWAI" is not a choice of route
    const rest = levelOf(others);
    return rest && /\bor\b/i.test(others) ? `${rest} or ${inter}` : rest ? `${rest} + ${inter}` : inter;
  }
  const withoutPg = text.replace(PG_PHRASE, " ");
  const found = LEVELS.filter(([re, label]) => re.test(label === "Graduate" ? withoutPg : text)).map(([, label]) => label);
  // a school level named with a higher one is a base requirement ("SSLC or equivalent; three-year diploma or degree":
  // KEA Motor Vehicle Inspector read "10th", 30 Dec), unless the notice offers it instead ("12th or Diploma")
  const higher = found.filter((l) => !SCHOOL.has(l));
  if (higher.length && higher.length < found.length && !schoolOrHigher(text)) return higher[0];
  return found[0] ?? null;
}

const PRO_BODY = String.raw`(?:ICAI|ACA|AICWA|ICWAI?|CA|CS|CMA|ICSI)`;
const PRO_INTER = new RegExp(String.raw`\bintermediate\s+(?:examination\s+|level\s+)?(?:of|in|from)\s+(?:the\s+)?${PRO_BODY}(?:\s*(?:\/|,|or|and)\s*${PRO_BODY})*\b`, "gi");
/** "CA/CMA Inter" for the professional intermediates a text names, else null. */
export function proInter(text: string): string | null {
  const hits = text.match(PRO_INTER);
  if (!hits) return null;
  const bodies = hits.join(" ").toUpperCase().match(/\b(ICAI|ACA|AICWA|ICWAI?|CA|CS|CMA|ICSI)\b/g) || [];
  const names = [...new Set(bodies.map((b) => (/^(ICAI|ACA|CA)$/.test(b) ? "CA" : /^(CS|ICSI)$/.test(b) ? "CS" : "CMA")))];
  return `${names.join("/")} Inter`;
}

const SCHOOL = new Set(["8th", "10th", "12th"]);
const src = (label: string) => LEVELS.find(([, l]) => l === label)![0].source;
const SCHOOL_RE = `(?:${["8th", "10th", "12th"].map(src).join("|")})`;
const HIGHER_RE = `(?:\\bITI\\b|diploma|graduat|bachelor|\\bdegree\\b|${BE})`;
// the two joined by "or" or "/" with at most two words between ("PUC pass or 3-year Diploma"), and no "and", "plus",
// "with" or ";" on the way
const GAP = String.raw`(?:(?!\b(?:and|plus|with|along)\b)[^;+]){0,50}?(?:\bor\b|/)\s*(?:(?!(?:and|plus|with|along)\b)[\w.'’-]+\s+){0,2}?`;
const SCHOOL_OR = [new RegExp(SCHOOL_RE + GAP + HIGHER_RE, "i"), new RegExp(HIGHER_RE + GAP + SCHOOL_RE, "i")];
function schoolOrHigher(text: string): boolean {
  return SCHOOL_OR.some((re) => re.test(text));
}

/**
 * "Graduate", "12th", "B.E./B.Tech"; posts asking different levels give the range ("10th–Graduate", 30 Nov
 * re-critique: "Varies by post" said nothing); "Varies by post" only for mixed specific degrees (MBBS, Nursing);
 * null when the notice gives nothing usable.
 */
// one answer per job: the list asks for it from several places on every render (1 Dec profile: ~1 s on a phone)
const qualificationLabelSeen = new WeakMap<JobNotification, string | null>();
export function qualificationLabel(job: JobNotification): string | null {
  if (qualificationLabelSeen.has(job)) return qualificationLabelSeen.get(job)!;
  const v = qualificationLabelRaw(job);
  qualificationLabelSeen.set(job, v);
  return v;
}
function qualificationLabelRaw(job: JobNotification): string | null {
  if (job.listText) return job.listText.qual;
  const texts = job.posts?.length
    ? job.posts.map((p) => p.qualification).filter(Boolean)
    : job.qualifications.filter(Boolean);
  const levels = new Set(texts.map(levelOf).filter((l): l is string => !!l));
  if (levels.size === 1) return [...levels][0];
  if (levels.size > 1) {
    const order = LEVELS.map(([, label]) => label);
    const ranks = [...levels].map((l) => order.indexOf(l));
    if (ranks.every((r) => r >= 0)) return `${order[Math.min(...ranks)]}–${order[Math.max(...ranks)]}`;
    return "Varies by post";
  }
  return null;
}

/** Short title without a trailing "(196 Posts)": the posts are shown on their own. */
export function cleanTitle(job: JobNotification): string {
  return (job.shortTitle || job.title).replace(/\s*\(\s*[\d,]+\s+posts?\s*\)\s*$/i, "");
}

/** "Central", or the state's name (Karnataka, Andhra Pradesh…). */
export function placeLabel(job: JobNotification): string {
  return job.isCentral ? "Central" : getStateBySlug(job.stateSlug)?.name || job.stateSlug.toUpperCase();
}

/**
 * The official website a notice comes from ("kea.kar.nic.in"), or null. District courts and many
 * state bodies host files on the government's S3WaaS service, whose address names no body: say so.
 */
export function sourceHost(job: JobNotification): string | null {
  for (const u of [job.officialPdfUrl, job.applyOnlineUrl]) {
    try {
      if (!u) continue;
      const host = new URL(u).hostname.replace(/^www\./, "");
      return /(^|\.)s3waas\.gov\.in$/.test(host) ? "official gov.in website" : host;
    } catch {
      // not a full URL
    }
  }
  return null;
}

// wording in front of the post that says nothing about it
const TITLE_BOILERPLATE = [
  /^(notification|advertisement|notice)\s+(for|of|regarding)\s+(the\s+)?/i,
  /^(direct\s+)?recruitment\s+(to|for|of)\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^(panel|engagement)\s+for\s+contract(ual)?\s+appointment\s+to\s+the\s+posts?\s+of\s+/i,
  /^applications?\s+(are\s+)?invited\s+for\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^applications?\s+(are\s+)?invited\s+from\s+[^,]{3,60}?\s+for\s+(the\s+)?/i,
  /^panel\s+for\s+(appointment\s+)?(on\s+)?contract(ual)?\s+(basis\s+)?(appointment\s+)?(to|of|for)\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^(appointment|engagement)\s+on\s+contract(ual)?\s+basis\s+(to|for|of)\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^walk[- ]?in[- ]?interview\s+(for\s+)?(the\s+)?((engagement|appointment|selection|recruitment)\s+)?((of|for|to)\s+)?(the\s+)?(posts?\s+of\s+)?/i,
  /^(vacancy\s+)?notification\s+inviting\s+applications\s+for\s+(filling\s+up\s+of\s+)?(the\s+)?(posts?\s+of\s+)?/i,
  /^applications?\s+(are\s+)?invited\s+from\s+.{3,100}?\s+for\s+(appointment\s+)?(on\s+a?\s*contract\s+basis\s+)?(to|of|for)\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^(essential\s+information\s+for\s+)?panel\s+formation\s+for\s+(appointment\s+to\s+)?/i,
  /^general\s+recruitment\s+for\s+the\s+posts?\s+of\s+/i,
  /^written\s+examination\s+for\s+(filling\s+up\s+of\s+)?/i,
  /^online\s+applications?\s+for\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^(engagement|appointment|selection|filling\s+up)\s+of\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^recruitment\s+notification\s+(for|of)\s+(the\s+)?(posts?\s+of\s+)?/i,
  /^posts?\s+of\s+/i,
];
/** Does the title open with wording that names no post ("Direct recruitment to the post of…", "General
 * Recruitment", "Written Examination for filling up of…")? */
export function opensWithBoilerplate(t: string): boolean {
  const x = t.trim();
  return /^(direct|general)?\s*recruitment$/i.test(x) || TITLE_BOILERPLATE.some((re) => re.test(x))
    || /^(direct|general)\s+recruitment\b/i.test(x);
}
// wording inside a title that the row says elsewhere (Contract / Deputation in the grey line, the
// grade in the notice) or that says nothing about the post
const TITLE_FILLER = [
  // "(on contract basis, 1 year)" as a whole: the row shows "Contract" on its own (1 Dec critique: "(on basis, 1 year)")
  /\s*\(\s*on\s+(a\s+)?(contract(ual)?|deputation|outsourcing|temporary|tenure|ad[- ]?hoc)\s+basis\b[^)]*\)/gi,
  /\s+on\s+(a\s+)?(contract(ual)?|deputation|outsourcing|temporary|tenure)\s+basis\b/gi,
  // what an earlier rule leaves of it ("(on basis)", "(on basis, 1 year)")
  /\s*\(\s*on\s+basis\b[^)]*\)/gi,
  /\s*\(general recruitment\)/gi,
  /\s+and\s+equivalent\s+(group[- ][a-d]\s+)?posts?\b/gi,
  /\s+in\s+various\s+(departments|disciplines)(\s+of\s+[A-Z][\w.]*)?/gi,
  /\s+in\s+level\s+\d+\s+of\s+(the\s+)?pay\s+matrix(\s*\(\s*7th\s+CPC\s*\))?/gi,
  /\b(full[- ]time\s*\/\s*part[- ]time|full[- ]time|part[- ]time)\s+/gi,
  /\bcontractual\s+/gi,
  // dates and codes: the job page has them
  /\s*,?\s*notification\s+(dated\s+[\d./-]+|[a-z0-9][\w/.-]*\d[\w/.-]*)/gi,
  /\s*,?\s*post\s+code[:\s]*[\w/.-]*\d[\w/.-]*/gi,
  /\s*\((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\)/gi,
  /\s*\((excluding|including|except)\b[^()]*\)/gi,
  // "Motor Vehicle Inspectors (Group C) by direct recruitment" (KEA, 30 Dec: the card read "...Inspectors by")
  /\s+(?:by|through)\s+(?:way\s+of\s+|the\s+)?(?:direct\s+recruitment|direct\s+selection|competitive\s+exam(?:ination)?)$/i,
  /\s+direct\s+recruitment$/i,
];
// over this many characters a title is cut down to the post names, when the notice lists them
const LONG_TITLE = 70;
// still long: the employing department or service at the end goes (the badge names the body)
const TRAILING_DEPARTMENT =
  /(\s*,\s*(directorate|department|ministry)\s+of\s+[^,]+|\s+(in|under)\s+(the\s+)?((directorate|department|ministry)\s+of\s+[^,]+|[^,]{3,80}?\s+(department|sub[\s-]+(ordinate\s+)?services?|subordinate\s+services?|services?)))(\s*,\s*(directorate|department)\s+of\s+[^,]+)*\s*$/i;
// a post name's aside that names an employer ("(Uttarakhand Jal Vidyut Nigam Ltd)") or is a note
// ("(form lists L.D Typist)"), not the post
const EMPLOYER_ASIDE = /\s*\((?=[^()]*\b(ltd|limited|corporation|nigam|board|company|authority|university|council|form|as per|see|lists)\b)[^()]*\)/gi;
// the room the post names get in a list title
const NAMES_ROOM = 80;

/** Without the department / service it ends with, when that leaves a usable title. */
function withoutDepartment(t: string): string {
  const cut = t.replace(TRAILING_DEPARTMENT, "").trim();
  return cut.length >= 12 ? cut : t;
}
// a batch / exam code after a post name ("Navik (General Duty) - CGEPT-01/27")
const NAME_CODE = /\s*[-–]\s*[A-Z]{2,}[-\s]?\d[\w/-]*$/;

/** The posts a notice lists, as many as fit in a list title, then "+N more". */
function postNames(job: JobNotification): string {
  const names = [...new Set((job.posts || [])
    // "Assistant Director (Statistics) / सहायक निदेशक (सांख्यिकी)": the row keeps the English name
    .map((p) => withoutDepartment((p.postName || "").replace(/\s*\/\s*[ऀ-෿].*$/, "").replace(EMPLOYER_ASIDE, "").replace(NAME_CODE, "").trim()))
    .filter(Boolean))];
  let out = "";
  let n = 0;
  for (const name of names) {
    const next = out ? `${out}, ${name}` : name;
    if (n > 0 && next.length > NAMES_ROOM) break;
    out = next;
    n += 1;
  }
  return n < names.length ? `${out} +${names.length - n} more` : out;
}

/** "Contract" / "Deputation" for the row's grey line (the title no longer says it). */
export function termsLabel(job: JobNotification): string | null {
  if (/deputation/i.test(job.title)) return "Deputation";
  if (CONTRACT.test(job.title)) return "Contract";
  return null;
}

const CONTRACT = /contract(?!or)|outsourc|ad[- ]?hoc|locum|tenure|temporary|fixed[- ]term|guest\s+(?:faculty|lecturer|teacher)/i;
// retired people: the title, or a pay line written for them; a mention of ex-servicemen elsewhere is
// only a reservation or an age relaxation
const FOR_RETIRED = /\bretired\b|\bretd\b|superannuat|pensioner|re-?employ|ex-?servicem[ae]n/i;
const RETIRED_PAY = /\bretired\b|\bretd\b/i;
// a PSU goes by its registered name; ESIC, municipal and city corporations, co-operatives and banks
// (a type of their own) are not
const PSU = /\b(?:limited|ltd)\b|corporation|\bnigam\b|airports authority/i;
const NOT_PSU = /municipal|city corporation|greater \w+ corporation|employees'? state insurance|co-?operative|sahakari|\bbank\b/i;

// Medicine: the degrees the notice asks for, or the post itself (many notices give no qualification
// text). "MS" alone is left out: it also means MS Office. Bio-medical engineering is not medicine.
const MEDICAL_DEGREE = /\b(?:mbbs|m\.b\.b\.s|bds|bams|bhms|bums|dnb|gnm|anm|nursing|pharmacy|b\.?\s?pharm|d\.?\s?pharm|m\.?\s?pharm|medicine|dental|nmc)\b/i;
const MEDICAL_POST = /\b(?:medical officer|doctors?|nurses?|nursing|pharmacy officer|pharmacists?|physicians?|surgeons?|senior residents?|junior residents?|dentists?|dental|ayurved\w*|homoeo\w*|unani|medicine|consultants? \(doctor)/i;

/** Jobs for those with a medical, nursing or pharmacy qualification. */
export function isMedicalJob(j: JobNotification): boolean {
  const quals = [...j.qualifications, ...(j.posts || []).map((p) => p.qualification)].join(" ");
  if (MEDICAL_DEGREE.test(quals.replace(/bio-?medical/gi, ""))) return true;
  return MEDICAL_POST.test([j.title, ...(j.posts || []).map((p) => p.postName)].join(" "));
}

/**
 * The list's qualification filter (values of QUALIFICATIONS in MajorRecruitmentsSection): one rule for the list and
 * for the counts on the home page's qualification bar, so a chip's number is what its list shows.
 */
export function matchesQualification(j: JobNotification, value: string): boolean {
  if (value === "ALL") return true;
  if (value === "medical") return isMedicalJob(j);
  if (value === "doctors" || value === "nursing" || value === "it") return hasJobType(j, value);
  const quals = `${j.qualifications.join(" ")} ${qualificationLabel(j) || ""}`.toLowerCase();
  const has = (...w: string[]) => w.some((x) => quals.includes(x));
  if (value === "10th") return has("10th", "matric");
  if (value === "12th") return has("12th", "intermediate");
  if (value === "graduate") return has("graduate", "bachelor", "degree");
  if (value === "tech") return has("iti", "diploma", "engineering", "tech");
  if (value === "teaching") return has("b.ed", "d.el.ed", "ctet", "stet");
  return true;
}

/**
 * Notices that are not a job open to the general public, labelled in the row and counted apart in Open
 * (30 Nov critique round 3, owner's choice: "Open · 264 jobs" counted these as jobs). Null for an ordinary job.
 */
// one answer per job: the list asks for it from several places on every render (1 Dec profile: ~1 s on a phone)
const engagementLabelSeen = new WeakMap<JobNotification, string | null>();
export function engagementLabel(job: JobNotification): string | null {
  if (engagementLabelSeen.has(job)) return engagementLabelSeen.get(job)!;
  const v = engagementLabelRaw(job);
  engagementLabelSeen.set(job, v);
  return v;
}
function engagementLabelRaw(job: JobNotification): string | null {
  if (job.listText) return job.listText.engagement;
  const text = [job.title, ...(job.posts || []).map((p) => p.postName || "")].join(" ");
  if (/apprentic/i.test(text)) return "Apprenticeship";
  if (/\bvolunteers?\b/i.test(text)) return "Volunteer";
  if (/\bLDCE\b|limited departmental|departmental (?:competitive )?exam|in-?service (?:candidates|employees)/i.test(text)) return "Departmental";
  if (/\bretired\b|\bretd\b|superannuat|pensioner|re-?employ/i.test(job.title) || RETIRED_PAY.test(job.salary || "")) return "For retired staff";
  if (/ex-?servicem[ae]n\s*(?:only|\))/i.test(job.title)) return "Ex-servicemen only";
  return null;
}

/** The kinds of job in the job list's "Type of job" filter, beside its sectors. */
export const JOB_KINDS: { value: string; label: string; test: (job: JobNotification) => boolean }[] = [
  {
    value: "contract",
    label: "Contract jobs",
    test: (j) => termsLabel(j) === "Contract" || CONTRACT.test([...j.keyHighlights, ...(j.posts || []).map((p) => p.postName)].join(" ")),
  },
  { value: "retired", label: "For retired people", test: (j) => FOR_RETIRED.test(j.title) || RETIRED_PAY.test(j.salary) },
  { value: "walkin", label: "Walk-in interviews", test: (j) => !!j.isWalkIn || /walk[- ]?in/i.test(j.title) },
  { value: "psu", label: "PSU jobs", test: (j) => PSU.test(j.organization) && !NOT_PSU.test(j.organization) },
];
// a title that names no post at all: the posts the notice lists say more
// titles that name no post: the post names take their place. "Important Notice" (BPSC, 147 posts) since 30 Nov.
const GENERIC_TITLE = /^(?:(employment|recruitment|job|vacancy|important|short|brief|detailed)\s+)?(notification|notice|advertisement|advt\.?)s?\b[^a-z]*$/i;
// advertisement / notice numbers ("Advt. No. 25/2025", "(Advt. 01/2026)", "Notification No. 12/2025"):
// lists leave them to the job page
const ADVT_NO = [
  /\s*[([]?\s*\b(?:advt\.?|advertisement)\s*(?:no\.?|number)?\s*[:.-]?\s*(?=[\w/.-]*\d)[\w/.-]+(?:\s*(?:dated|dt\.?)\s*[\d/.-]+)?\s*[)\]]?/gi,
  /\s*[([]?\s*\b(?:(?:employment|recruitment)\s+)?(?:notification|notice)\s+(?:no\.?|number)\s*[:.-]?\s*(?=[\w/.-]*\d)[\w/.-]+\s*[)\]]?/gi,
];
/** "(Advt. No. 11(XVII)/2021 & 81/2024)" removed to its matching bracket. */
function dropAdvtGroup(t: string): string {
  const i = t.search(/\(\s*advt/i);
  if (i < 0) return t;
  let depth = 0;
  for (let k = i; k < t.length; k++) {
    if (t[k] === "(") depth++;
    else if (t[k] === ")" && --depth === 0) return `${t.slice(0, i)} ${t.slice(k + 1)}`;
  }
  return t.slice(0, i);
}

export function withoutAdvtNo(t: string): string {
  t = dropAdvtGroup(dropAdvtGroup(t));
  for (const re of ADVT_NO) t = t.replace(re, " ");
  return t.replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, "").trim();
}

/**
 * Title for lists that already show the body: the post first ("Assistant Statistical Officer in
 * A.P. Economics…"), from the full title (the stored short title is often cut before the post);
 * the layout clips it to two lines.
 */
// one answer per job: the list asks for it from several places on every render (1 Dec profile: ~1 s on a phone)
const rowTitleSeen = new WeakMap<JobNotification, string>();
export function rowTitle(job: JobNotification): string {
  if (rowTitleSeen.has(job)) return rowTitleSeen.get(job)!;
  const v = rowTitleRaw(job);
  rowTitleSeen.set(job, v);
  return v;
}
function rowTitleRaw(job: JobNotification): string {
  if (job.listText) return job.listText.title;
  let t = (job.title || "").trim();
  const org = job.organization || "";
  if (org && t.toLowerCase().startsWith(org.toLowerCase())) t = t.slice(org.length).replace(/^[\s,:–—-]+/, "");
  const code = job.orgShortCode;
  if (code && t.startsWith(code + " ")) t = t.slice(code.length + 1);
  for (let i = 0; i < 3; i++) for (const re of TITLE_BOILERPLATE) t = t.replace(re, "");
  t = t.replace(/\s*\(\s*[\d,]+\s+posts?\s*\)\s*$/i, "").trim();
  for (const re of TITLE_FILLER) t = t.replace(re, " ");
  t = t.replace(/\s+([,)])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, "").trim();
  const withNo = t;
  t = withoutAdvtNo(t).replace(/(?:\s*,){2,}/g, ",").replace(/,\s*$/, "");
  const postList = postNames(job);
  if (GENERIC_TITLE.test(t) && postList) t = postList;
  // a long title: first without the department or service it ends with; still long, the post names
  if (t.length > LONG_TITLE) t = withoutDepartment(t);
  if (t.length > LONG_TITLE && postList && postList.length < t.length - 10) t = postList;
  if (t.length < 6) {
    // nothing left but the number: the posts, else the short title without it, else as published
    const short = withoutAdvtNo(cleanTitle(job));
    const shortNoCode = code && (short === code || short.startsWith(code + " ")) ? short.slice(code.length + 1) : short;
    t = postList || (shortNoCode.length >= 6 ? shortNoCode : withNo);
  }
  t = rowName(englishName(t), postList);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// what a notice says around its post, which a row says elsewhere or not at all (4 Dec, owner's choice: rows name
// the post as people search it; "460 Fire Fighter (Group C) posts" -> "Fire Fighter")
// a year is dropped only when it is this year's or later: an older round keeps its own ("Examination, 2024")
const THIS_YEAR = new Date().getFullYear();
const ROW_NOISE: [RegExp, string | ((m: string) => string)][] = [
  [/^\d[\d,]*\s+(?:vacant\s+)?(?=[A-Za-z])/, ""],                                  // "460 Fire Fighter", "16 vacant …"
  // the cadre in words at the end: the row says it ("· Kalyana Karnataka (KK)")
  [/\s+(?:in|under)\s+(?:the\s+)?(?:kalyana[\s-]*karnataka|rest\s+of\s+karnataka|residual\s+parent)(?:\s+(?:local|regional))?\s+cadre\s*$/i, ""],
  [/\s+[–-]\s*\d[\d,]*\s+posts?\b/gi, ""],                                         // "… – 2 posts"
  [/,?\s+and\s+other\s+(?:group[\s-]*[a-d]\s+)?posts?\b/gi, ""],                   // "…, Manchitrakar and other Group C posts"
  [/[,\s]*\b20\d\d-\d{2}\s+residual\s+RPC\b/gi, " (RPC)"],                          // "…, 2026-27 residual RPC"
  [/,?\s*\bof\s+20\d\d(?:-\d{2,4})?\b/gi, ""],                                     // what an advert number leaves: ", of 2025"
  [/(?<!\b(?:of|Selection))\s+(?:vacant\s+)?posts(?=\s*(?:\(|,|$))/gi, ""],        // "… posts"; not "Selection Posts", "of Posts"
  [/(?<=\S)\s*\(\s*group[\s-]*[a-d]\s*\)/gi, ""],                                  // "(Group C)"
  [/(?<=\S)[,\s]+group[\s-]*[a-d]\b(?=\s*(?:[,(]|$))/gi, ""],                       // ", Group-B", " Group C"
  [/[,\s–-]*(?<![/\d])\b20\d\d(?:-\d{2,4})?\b(?![-–/]\d)(?=\s*(?:\(|,|$|[-–]))/g,   // ", 2026", "-2026"; not 901/2025
    (m) => (Number((m.match(/20\d\d/) || ["0"])[0]) >= THIS_YEAR ? "" : m)],
  [/\s*[-–(]?\s*\b(?:first|second|third|fourth|fifth|\d+(?:st|nd|rd|th))\s+NCA\s+notification\)?/gi, ""],
  [/\s*[-–:]?\s*\brecruitment(?:\s+notification)?\s*$/i, ""],                     // "… recruitment notification"
  [/^(?:[A-Za-z ]{0,30}\s)?recruitment\s*[-–:]\s*/i, ""],                          // "Faculty Recruitment - …"
  [/^district[\s-]*wise\s*:\s*/i, ""],
  [/^call\s+for\s+applications?\s*[:–-]\s*/i, ""],
  [/^(?:temporary\s+)?engagement\s+of\s+(?:the\s+)?/i, ""],
];
// nothing left that names a post: the notice's post names instead
const NO_POST = /^(?:engagement|employment notification|notification|advertisement|hiring|an opportunity|interview notice)\b|^(?:group|grade)[\s-]*[a-d]?[ivx\d]*$/i;

/** A row's name for the post: the notice's wording around it gone, the searched short form added ("First Division
 *  Assistant (FDA)"); the KK/RPC cadre stays for the row to say. */
function rowName(t: string, postList: string): string {
  let s = t;
  // twice: one removal can uncover another ("Supervisor Trainee - 2027 Recruitment")
  for (let i = 0; i < 2; i++) {
    for (const [re, by] of ROW_NOISE) s = typeof by === "string" ? s.replace(re, by) : s.replace(re, by);
  }
  s = s.replace(/\(\s*\)/g, "").replace(/\s+([,)])/g, "$1").replace(/\s{2,}/g, " ")
    .replace(/^[\s,;:–—-]+|[\s,;:–—(-]+$/g, "").trim();
  if ((s.length < 4 || NO_POST.test(s)) && postList) s = postList;
  if (s.length < 4) return t;
  const abbr = SHORT_FORMS.find(([re, a]) => re.test(s) && !new RegExp(`\\b${a}\\b`).test(s));
  if (abbr && !new RegExp(`${abbr[0].source}\\s*\\((?!KK|RPC|HK|NKK|Non-KK)`, "i").test(s)) {
    s = s.replace(abbr[0], (m) => `${m} (${abbr[1]})`);
  }
  return s;
}

// posts searched by their short form ("kea fda", "vao kk", "jrf"); the search titles use them too
export const SHORT_FORMS: [RegExp, string][] = [
  [/\bFirst Division Assistants?\b/i, "FDA"], [/\bSecond Division Assistants?\b/i, "SDA"],
  [/\bVillage Administrat(ive|ion) Officers?\b/i, "VAO"], [/\bPanchayat Development Officers?\b/i, "PDO"],
  [/\bLower Division Clerks?\b/i, "LDC"], [/\bUpper Division Clerks?\b/i, "UDC"], [/\bMulti[- ]Tasking Staff\b/i, "MTS"],
  [/\bJunior Research Fellows?\b/i, "JRF"], [/\bSenior Research Fellows?\b/i, "SRF"], [/\bData Entry Operators?\b/i, "DEO"],
  [/\bJunior Engineers?\b/i, "JE"], [/\bAssistant Engineers?\b/i, "AE"], [/\bTrained Graduate Teachers?\b/i, "TGT"],
  [/\bPost Graduate Teachers?\b/i, "PGT"], [/\bPrimary Teachers?\b/i, "PRT"],
];

// Indic scripts (Devanagari to Sinhala) with joiners and the spaces between their words
const INDIC_RUN = /[ऀ-෿][ऀ-෿‌‍\s.]*/g;
// how a notice says its group and cadre, which the row shows on its own ("· Kalyana Karnataka (KK)")
// only at the end of the name, where nothing else depends on it ("… under Kalyana Karnataka Region (371-J …)" stays)
const GROUP_AND_REGION = [
  /,?\s*(?:in\s+(?:the\s+)?)?(?:kalyana[\s-]*karnataka|rest\s+of\s+karnataka)\s+region\s*$/i,
  /\s+(?:vacant\s+)?posts?\s+in\s+group[\s-]*[a-d]\s*$/i,
];
/**
 * The English name when the notice gives one beside the regional name ("ಜವಳಿ ತನಿಖಾಧಿಕಾರಿ (Textile Inspector)" ->
 * "Textile Inspector"), without the group and region wording the row says apart ("Textile Inspector posts in
 * Group-C, Kalyana-Karnataka region" -> "Textile Inspector"). 4 Dec, owner: the two halves of KEA's Textile
 * Inspector recruitment read as two different jobs. A name with no English is left as it is.
 */
export function englishName(t: string): string {
  let s = t;
  const latin = s.replace(INDIC_RUN, " ");
  // English words of a name ("more" of "+3 more" is not one): none -> the regional name stays
  const words = (latin.replace(/\+\d+\s+more\b/gi, " ").match(/[A-Za-z]{3,}/g) || []);
  if (words.length && latin.trim() !== s.trim()) {
    s = latin.replace(/\(\s*[,;/-]*\s*\)/g, " ").replace(/\s{2,}/g, " ").trim().replace(/^[\s,;:–—/-]+/, "")
      .replace(/^\(([^()]*)\)/, "$1").replace(/\(\s*$/, "").trim();
  }
  const before = s;
  for (const re of GROUP_AND_REGION) s = s.replace(re, " ");
  s = s.replace(/\s+([,)])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,;:–—-]+|[\s,;:–—(-]+$/g, "").trim();
  return s.length >= 4 ? s : before;
}

/** "in 3 days" / "Tomorrow" / "Today" for an exam date. */
export function examWhen(date: string): string {
  const d = daysUntil(date);
  return d <= 0 ? "Today" : d === 1 ? "Tomorrow" : `in ${d} days`;
}

/**
 * "Answer key out · result awaited · 04 Nov" as the stage and the date, one per line ("result
 * awaited" follows from the stage): a narrow date column would otherwise break it anywhere.
 */
function StageLines({ text }: { text: string }) {
  const parts = text.split(" · ");
  if (parts.length < 2) return <>{text}</>;
  const shown = parts.length > 2 ? [parts[0], parts[parts.length - 1]] : parts;
  return <>{shown.map((p, i) => <span key={i} className="block">{p}</span>)}</>;
}

/** How soon a last date is, and whether that is close enough to stand out (a week or less). */
export function closesIn(date: string): { text: string; urgent: boolean } | null {
  const d = getDaysRemaining(date);
  if (d < 0) return null;
  return { text: d === 0 ? "Closes today" : d === 1 ? "Closes tomorrow" : `${d} days left`, urgent: d <= 7 };
}

/**
 * What the date in an exam row is for, as its document names it: "Interview", "Skill Test", else "Exam".
 * 30 Nov critique: GPSC interview schedules read "Exam 30 Nov".
 */
export function examLabel(exam: ExamDateEntry): string {
  const event = exam.stage ? stageEvent(exam.stage) : "";
  if (event && event.length <= 16) return event.charAt(0).toUpperCase() + event.slice(1);
  // the schedule's own words when the reading gave no event (1 Dec critique: PSSSB counselling read "Exam")
  const said = exam.stage ? `${exam.stage.title} ${exam.stage.summary || ""}` : "";
  for (const [re, label] of EVENT_WORDS) if (re.test(said)) return label;
  return "Exam";
}

const EVENT_WORDS: [RegExp, string][] = [
  [/counsell?ing/i, "Counselling"],
  [/document\s+verification|verification\s+of\s+(?:certificates|documents)|\bDV\b/i, "Verification"],
  [/physical\s+(?:efficiency|measurement|standards?|endurance)\s+test|\bP[ES]T\b/, "Physical test"],
  [/skill\s+test|typing\s+test|trade\s+test|proficiency\s+test/i, "Skill test"],
  [/medical\s+(?:examination|test)/i, "Medical exam"],
];

/** Open, but the notice gives no last date: the row says so instead of a bare "Open" (principle 4). */
export function lastDateUnstated(job: JobNotification): boolean {
  return (job.status === "APPLY_OPEN" || job.status === "LAST_DATE_NEAR") && !job.applicationEndDate;
}

export function JobDeadline({ job, exam }: { job: JobNotification; exam?: ExamDateEntry | null }) {
  if (exam) {
    return (
      <>
        <span className="text-ink-2">
          {examLabel(exam)} <b className="text-ink">{formatDateShort(exam.date)}</b>
          {exam.tentative && <span className="text-muted"> (tentative)</span>}
        </span>
        <span className="text-[12px] font-semibold text-navy">{examWhen(exam.date)}</span>
      </>
    );
  }
  const open = job.status === "APPLY_OPEN" || job.status === "LAST_DATE_NEAR";
  if (job.status === "UPCOMING" && job.applicationStartDate) {
    return (
      <>
        <span className="text-ink-2">Opens <b className="text-ink">{formatDateShort(job.applicationStartDate)}</b></span>
        {job.applicationEndDate && (
          <span className="text-[12px] text-muted">Last date {formatDateShort(job.applicationEndDate)}</span>
        )}
      </>
    );
  }
  if (open && job.applicationEndDate) {
    const soon = closesIn(job.applicationEndDate);
    return (
      <>
        <span className="text-ink-2">
          {job.isWalkIn && "Walk-in "}
          <b className="text-ink">{formatDateShort(job.applicationEndDate)}</b>
        </span>
        {soon && (
          <span className={cn("text-[12px]", soon.urgent ? "font-semibold text-saffron" : "text-muted")}>{soon.text}</span>
        )}
      </>
    );
  }
  if (lastDateUnstated(job)) {
    return (
      <>
        <span className="text-ink-2">Last date: see notice</span>
        {job.notificationDate && <span className="text-[12px] text-muted">Notified {formatDateShort(job.notificationDate)}</span>}
      </>
    );
  }
  const stage = job.inProgress ? stageSummary(job) : null;
  const text = stage
    ? stage
    : job.status === "ADMIT_CARD_OUT"
      ? job.examDate ? `Admit card out · exam ${formatDateShort(job.examDate)}` : "Admit card out"
      : job.status === "RESULT_OUT"
        ? "Result out"
        : stageSummary(job) || (open ? "Last date: see notification" : "Applications closed");
  return (
    <span className={cn("font-bold", STATUS_STYLE[job.status]?.text || "text-ink-2")}>
      <StageLines text={text} />
    </span>
  );
}

interface Props {
  job: JobNotification;
  /** Extra chips after the facts (district quota, etc.). */
  extra?: React.ReactNode;
  /** Show this exam date on the bottom line instead of the last date. */
  exam?: ExamDateEntry | null;
  /** Top-right control (e.g. save button); sits above the card's link. */
  action?: React.ReactNode;
  className?: string;
}

/**
 * Job card with a stage-coloured stripe: organisation, title, key facts as chips, then the
 * deadline (or the stage). The whole card is the link; `action` stays clickable on top.
 */
export function JobListCard({ job, extra, exam, action, className }: Props) {
  const style = STATUS_STYLE[job.status] || STATUS_STYLE.UPCOMING;
  const qual = qualificationLabel(job);
  const age = job.ageKnown !== false && job.maxAge > 0 ? formatAgeRange(job) : null;
  const chips = [
    job.totalVacancies ? `${job.totalVacancies.toLocaleString("en-IN")} post${job.totalVacancies === 1 ? "" : "s"}` : null,
    qual,
    age,
  ].filter(Boolean) as string[];

  return (
    <article
      className={cn(
        "group relative h-full flex flex-col rounded-xl bg-surface border border-line shadow-2xs overflow-hidden pl-5 pr-4 py-3.5 transition-colors hover:border-navy/50",
        className
      )}
    >
      <span className={cn("absolute left-0 inset-y-0 w-1.5", style.stripe)} aria-hidden />

      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 min-w-0">
          <abbr title={job.organization} className="shrink-0 no-underline px-1.5 py-0.5 rounded bg-navy-tint text-navy font-bold text-[12px] leading-none border border-navy-line">
            {/* the place follows, so "KPSC · Kerala" keeps only the code here */}
            {job.orgShortCode.split(" · ")[0]}
          </abbr>
          <span className="text-[12px] text-muted truncate">{placeLabel(job)}</span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          <span className={cn("text-[12px] font-bold", style.text)}>{style.label}</span>
          {action && <span className="relative z-10">{action}</span>}
        </span>
      </div>

      <h3 className="mt-1.5 font-bold text-[15px] sm:text-base leading-snug text-ink group-hover:text-navy">
        <Link href={getJobCanonicalPath(job)} className="after:absolute after:inset-0">
          {/* "(196 Posts)" at the end repeats the posts chip */}
          {rowTitle(job)}
        </Link>
      </h3>

      {(chips.length > 0 || extra) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="px-2 py-0.5 rounded-full bg-subtle border border-line-soft text-[12px] text-ink-2">
              {c}
            </span>
          ))}
          {extra}
        </div>
      )}

      <div className="mt-auto pt-2.5">
        <div className="pt-2.5 border-t border-line-soft flex items-center justify-between gap-2 text-[13px]">
          <JobDeadline job={job} exam={exam} />
        </div>
      </div>
    </article>
  );
}


/**
 * The date that matters and how soon, on one line at the end of a list row's second line:
 * "05 Nov · today", "Walk-in 19 Nov · 14 days left", "Exam 11 Nov · in 6 days", "Answer key out · 04 Nov".
 */
function RowDate({ job, exam, countdown = true }: { job: JobNotification; exam?: ExamDateEntry | null; countdown?: boolean }) {
  const open = job.status === "APPLY_OPEN" || job.status === "LAST_DATE_NEAR";
  if (exam) {
    return (
      <>
        <span className="text-muted">{examLabel(exam)} </span>
        <b className="text-ink">{formatDateShort(exam.date)}</b>
        <span className={daysUntil(exam.date) <= 1 ? "font-bold text-saffron" : "font-semibold text-navy"}> · {examWhen(exam.date).toLowerCase()}</span>
      </>
    );
  }
  if (job.status === "UPCOMING" && job.applicationStartDate) {
    return (
      <>
        <span className="text-muted">Opens </span>
        <b className="text-ink">{formatDateShort(job.applicationStartDate)}</b>
        {job.applicationEndDate && <span className="text-muted"> · closes {formatDateShort(job.applicationEndDate)}</span>}
      </>
    );
  }
  if (open && job.applicationEndDate) {
    const soon = closesIn(job.applicationEndDate);
    return (
      <>
        {job.isWalkIn && <span className="text-muted">Walk-in </span>}
        <b className="text-ink">{formatDateShort(job.applicationEndDate)}</b>
        {soon && countdown && (
          <span className={soon.urgent ? "font-semibold text-saffron" : "text-muted"}>
            {" · "}{soon.text.replace("Closes ", "")}
          </span>
        )}
      </>
    );
  }
  if (lastDateUnstated(job)) return <span className="text-muted">Last date: see notice</span>;
  const style = STATUS_STYLE[job.status] || STATUS_STYLE.UPCOMING;
  const stage = job.inProgress ? stageSummary(job) : null;
  if (stage) {
    // the stage and its date ("result awaited" follows from the stage)
    const parts = stage.split(" · ");
    return <span className="font-semibold text-ink-2">{parts.length > 2 ? `${parts[0]} · ${parts[parts.length - 1]}` : stage}</span>;
  }
  return <span className={cn("font-bold", style.text)}>{style.label}</span>;
}

/** What a screen reader hears after a row's title: the date that matters, as the row shows it. */
function deadlineText(job: JobNotification, exam?: ExamDateEntry | null): string {
  const open = job.status === "APPLY_OPEN" || job.status === "LAST_DATE_NEAR";
  if (exam) return `${examLabel(exam).toLowerCase()} ${formatDateShort(exam.date)}`;
  if (lastDateUnstated(job)) return "last date not stated, see the notice";
  if (job.status === "UPCOMING" && job.applicationStartDate) {
    const end = job.applicationEndDate ? `, last date ${formatDateShort(job.applicationEndDate)}` : "";
    return `opens ${formatDateShort(job.applicationStartDate)}${end}`;
  }
  if (open && job.applicationEndDate) return `${job.isWalkIn ? "walk-in" : "last date"} ${formatDateShort(job.applicationEndDate)}`;
  return (job.inProgress && stageSummary(job)) || (STATUS_STYLE[job.status] || STATUS_STYLE.UPCOMING).label;
}

/**
 * Compact list row (phones and tablets): stage dot and the title (with the body's code) across the
 * whole width, then one line of facts with the date and `action` at its end (the facts give way first).
 * The full name and the age are on the job page. No box; rows are separated by lines. The whole row is
 * the link; `action` sits on top.
 */
export function JobRow({ job, exam, action, title, showStage = false, note, hidePlace = false, also, countdown = true }: {
  job: JobNotification;
  /** The same recruitment's notice for the other cadre (KK / RPC): "Also: Kalyana Karnataka (KK), 563 posts". */
  also?: { href: string; label: string };
  /** On the job's own state page: no state name; the qualification takes its place on phones. */
  hidePlace?: boolean;
  exam?: ExamDateEntry | null;
  action?: React.ReactNode;
  /** The title to show, when the list needs a fuller one than rowTitle (two look-alike rows). */
  title?: string;
  /** Say the stage in words (lists that mix stages: All, search results); the dot alone is colour only. */
  showStage?: boolean;
  /** What changed today ("New", "Result"), shown before the title in the Today list. */
  note?: string;
  /** "· 10 days left" / "· today" after the last date; off in the Today list (26 Dec, owner's choice). */
  countdown?: boolean;
}) {
  const style = STATUS_STYLE[job.status] || STATUS_STYLE.UPCOMING;
  // 11 Dec (owner's choice, every list): line 2 = who can apply (qualification; no age) with the date at its end,
  // line 3 = posts and terms on the left, the state on the right
  const qual = qualificationLabel(job);
  const engagement = engagementLabel(job);
  const posts = job.totalVacancies ? `${job.totalVacancies.toLocaleString("en-IN")} post${job.totalVacancies === 1 ? "" : "s"}` : null;
  // not when the body's label already names it ("APPSC · Andhra Pradesh"), nor on the state's / body's own page
  const placeText = hidePlace ? null : placeLabel(job);
  const place = placeText && !job.orgShortCode.includes(placeText) ? placeText : null;
  const terms = termsLabel(job);

  return (
    <div className="relative flex gap-3 pl-3 pr-1.5 pt-3 pb-1.5 hover:bg-subtle active:bg-subtle transition-colors">
      <span aria-hidden className={cn("mt-[7px] w-2 h-2 rounded-full shrink-0", style.stripe)} />
      <div className="min-w-0 flex-1">
        <Link
          href={getJobCanonicalPath(job)}
          className="block pr-1.5 font-semibold text-[14px] leading-snug text-ink after:absolute after:inset-0"
        >
          {note && <span className="text-saffron font-bold">{note} · </span>}
          <b className="text-navy">{job.orgShortCode}</b>
          {/* a name of several words ("School Education Dept, AP", "APPSC · Andhra Pradesh") would run into the title */}
          {/\s/.test(job.orgShortCode) ? <span className="text-faint" aria-hidden> · </span> : " "}
          {title ?? rowTitle(job)}
          <span className="sr-only">, {job.organization}, {deadlineText(job, exam)}</span>
        </Link>
        {/* line 2: the stage (mixed lists) and who can apply; the date at its end */}
        <div className="flex items-center gap-2 text-[12px] leading-tight">
          <p className="min-w-0 flex-1 truncate text-ink-2">
            {showStage && <b className={cn("font-semibold", style.text)}>{style.label}{qual ? " · " : ""}</b>}
            {qual}
          </p>
          <p className="shrink-0 whitespace-nowrap">
            <RowDate job={job} exam={exam} countdown={countdown} />
          </p>
          {action && <span className="relative z-10 shrink-0">{action}</span>}
        </div>
        {/* line 3: posts (never cut) and terms; the state at the right */}
        {(posts || engagement || terms || place) && (
          <div className="mt-0.5 pb-2 pr-1.5 flex items-baseline gap-3 text-[12px] leading-snug text-muted">
            <p className="min-w-0 flex-1 flex">
              {posts && <span className="shrink-0 whitespace-nowrap">{posts}</span>}
              <span className="min-w-0 truncate">
                {engagement && <>{posts ? " · " : ""}<b className="font-semibold text-ink-2">{engagement}</b></>}
                {terms && <span className="hidden sm:inline">{posts || engagement ? " · " : ""}{terms}</span>}
              </span>
            </p>
            {place && <p className="shrink-0 max-w-[45%] truncate text-right">{place}</p>}
          </div>
        )}
        {also && (
          <Link href={also.href} className="relative z-10 -my-1.5 inline-flex min-h-[44px] items-center text-[12px] font-semibold text-navy underline underline-offset-2 hover:text-saffron">
            {also.label}
          </Link>
        )}
      </div>
    </div>
  );
}
