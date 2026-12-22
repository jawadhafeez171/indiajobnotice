import { JobNotification, formatAgeRange, isJobApplicationClosed, todayIST } from "@/data/jobs";
import { SHORT_FORMS, cleanTitle, englishName, opensWithBoilerplate, qualificationLabel, rowTitle, withoutAdvtNo } from "@/components/jobs/JobListCard";
import { payRange, PayRange } from "@/lib/pay";
import { getStateBySlug } from "@/config/states";
import { noticeArea } from "@/lib/internal-links";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMon = (iso: string) => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]}`;

/** Year of the recruitment: the notification's own dates, else today (IST). */
export function jobYear(job: JobNotification): string {
  return (job.applicationStartDate || job.notificationDate || job.applicationEndDate || todayIST()).slice(0, 4);
}

/** The short title without a cut-off ending ("… posts in…" -> "… posts"). */
function baseTitle(job: JobNotification): string {
  return cleanTitle(job)
    .replace(/\s*…\s*$/, "")
    .replace(/\s+(in|of|for|and|the|to|at|on|with|under|from|by)$/i, "")
    .replace(/[\s,;:–-]+$/, "")
    .trim();
}

/**
 * Search results show about 60-65 characters before cutting; the site name the layout adds comes after and may be
 * cut. 25 Nov: 60 cut the post itself ("KEA Assistant Public 2026" for Assistant Public Prosecutor), and those pages
 * sat at position 5 with 1% clicks; the post's name is what people search, so it comes first.
 */
const TITLE_MAX = 65;
const STOP_END = /\s+(?:in|of|for|and|or|the|to|at|on|with|under|from|by|against|as|cum|per|via|&|-|–|\/)$/i;
// Indic scripts (U+0900 Devanagari to U+0DFF Sinhala) with zero-width joiners and spaces between their words
const INDIC =/[ऀ-෿][ऀ-෿‌‍\s]*/g;

/**
 * The name a search title starts with: the stored short title without advert numbers or post codes; when that
 * opens with wording that names no post ("APPSC Direct Recruitment to the post", "TPSC General Recruitment",
 * 18 Nov), the body's short code and the post instead: "APPSC Assistant Statistical Officer".
 */
function seoName(job: JobNotification): string {
  // the badge may say "APPSC · AP" when two bodies share a code (disambiguateCodes): the title uses the code
  const code = (job.orgShortCode || "").split(" · ")[0].trim();
  const strip = (t: string) => withoutAdvtNo(t.replace(/\s*,?\s*\(?\badvt\.?\s*(?:no\.?)?\s*[:.-]?\s*\d+\s+of\s+\d{4}\)?/gi, ""))
    .replace(/\s+,/g, ",").replace(/^(\S+),\s*/, "$1 ")
    .replace(/\s*,?\s*post\s+code[:\s]*[\w/.-]*\d[\w/.-]*/gi, "")
    .replace(/\s+(in|of|for|and|the|to|at|on|with|under|from|by)$/i, "").replace(/[\s,;:–-]+$/, "").trim();
  const base = strip(baseTitle(job));
  const rest = code && base.startsWith(code + " ") ? base.slice(code.length + 1) : base;
  if (!code || code.length > 16 || !opensWithBoilerplate(rest)) return base;
  // the body named again at the end ("Teaching Faculty at ESIC") goes
  const post = rowTitle(job).replace(/\s*…\s*$/, "").split(` at ${code}`).join("").split(` of ${code}`).join("").trim();
  if (!post || opensWithBoilerplate(post)) return base;
  return strip(post.toLowerCase().startsWith(code.toLowerCase() + " ") ? post : `${code} ${post}`);
}

/** Brackets that close: an unclosed "(" and what follows go (or only the "(" when little would be left); a ")"
 *  with no "(" goes. 25 Nov: 61 of 838 titles ended inside a bracket ("… (Rec No.", "… (Music 2026"). */
function balanced(t: string): string {
  let out = "";
  const open: number[] = [];
  for (const ch of t) {
    if (ch === "(") { open.push(out.length); out += ch; }
    else if (ch === ")") { if (open.length) { open.pop(); out += ch; } }
    else out += ch;
  }
  while (open.length) {
    const i = open.pop() as number;
    out = i >= 20 ? out.slice(0, i) : out.slice(0, i) + out.slice(i + 1);
  }
  return out;
}

/** A title fit for a search result: one script (the Hindi half of "Stenographer Grade-2-ग्रेड-2" goes when English
 *  is there), brackets closed, no dangling advert-number stub or joining word at the end. */
function tidy(t: string): string {
  const latin = t.replace(INDIC, " ");
  let s = (latin.match(/[A-Za-z]{2,}/g) || []).length >= 2 ? latin : t;
  s = balanced(s.replace(/[-–]+(?=\s|\)|$)/g, " ").replace(/\(\s*\)/g, " ").replace(/\s{2,}/g, " "));
  for (let i = 0; i < 3; i++) {
    s = s.replace(/\s*\(?\b(?:rec(?:ruitment)?|advt|advertisement|notification|notice)\.?\s*no\.?\s*$/i, "")
      .replace(STOP_END, "").replace(/[\s,;:(–-]+$/, "").trim();
  }
  return s;
}

// Search titles (4 Dec, owner: "maximise SEO"). Search Console, Oct–Dec: the words most searched with a job page were
// "2026", "recruitment", the state's name ("karnataka" third), "notification", "last date". The 25 Nov titles dropped
// "Recruitment" whenever the name was long (156 of 243 open titles: "Ministry of Finance Member 2026", shown 206 times
// for "ministry of finance recruitment"), never named the state ("KEA Fire Station Officer" for "fire station officer
// recruitment karnataka"), cut inside hyphenated words ("KEA Assistant Public" for Prosecutor-cum-…) and led with
// codes nobody searches (PDSJ, OPDDJ, SUPAUL for district courts). Shape now:
//   "<State> <Body> <Post> Recruitment 2026: <N> Posts, Last Date <d Mon>"
// shortened in this order until it fits: posts count, state, the post's asides, later posts of a list, a word cut.
// "Recruitment" (or "Notification" for an examination) and the last date of an open notice always stay.

// up to ~70 characters: Google shows about 60-65 and reads the rest; the site name after it may go
const SEO_TITLE_MAX = 70;

// codes people search as they are; other short codes are the agent's initials ("CUST", "UOC", "PDSJ")
const KNOWN_CODES = new Set(("UPSC SSC IBPS RRB RRC KVS NVS ESIC EPFO AIIMS ISRO DRDO BARC CSIR ICAR ICMR IIT NIT IISER IIM " +
  "CRPF BSF CISF ITBP SSB NSG ICG NDA BHEL BEL BEML HAL SAIL GAIL ONGC NTPC NHPC NLC IOCL BPCL HPCL CIL SCCL NMDC " +
  "MIDHANI ECIL NPCIL CPRI NAL SBI RBI NABARD SIDBI LIC GIC NIACL UIIC FCI CWC AAI DMRC BMRC KMRL CMRL NHM NHAI " +
  "KEA KPSC KSP KPTCL BESCOM HESCOM MESCOM GESCOM KSRTC BMTC KSEB TNPSC TNUSRB TRB MRB TNPDCL APPSC APSLPRB " +
  "TSPSC TGPSC TSLPRB TGSLPRB MHSRB BPSC BSSC BPSSC CSBC BTSC WBPSC WBSSC WBPRB MPSC MPESB UPPSC UPSSSC UPPRPB " +
  "RPSC RSMSSB HPSC HSSC PPSC PSSSB GPSC GSSSB OPSC OSSC OSSSC JPSC JSSC CGPSC UKPSC UKSSSC HPPSC HPRCA DSSSB " +
  "APSC SLPRB ADRE NPSC MPSC TPSC JKSSB JKPSC").split(" "));


/** The body as searched: a code people know, else its own short name ("University of Calicut", "Kolkata Police",
 *  "Vaishali District Court"), else the code. */
const SHARED_CODES: Record<string, string> = { "KPSC|kerala": "Kerala PSC", "MPSC|meghalaya": "Meghalaya PSC", "MPSC|manipur": "Manipur PSC", "MPSC|mizoram": "Mizoram PSC" };

function seoBody(job: JobNotification): string {
  const code = (job.orgShortCode || "").split(" · ")[0].trim();
  const org = (job.organization || "").trim();
  // a code two states share: the one people outside the state read as the other (Kerala's KPSC is Karnataka's to a
  // Karnataka reader, 11 Dec critique); Kerala candidates search "Kerala PSC" anyway
  const shared = SHARED_CODES[`${code}|${job.stateSlug}`];
  if (shared) return shared;
  if (code && (KNOWN_CODES.has(code) || org.includes(`(${code})`))) return code;
  // district courts: the district, which is what people search ("patna civil court clerk")
  if (/\b(district|sessions?)\s*(&|and)?\s*(sessions?\s+)?(judge|court)|civil court|district legal services/i.test(org)) {
    const place = org.split(/,\s*/).slice(1).join(", ").replace(/\s+at\s+.*$/i, "").replace(/^(district|distt\.?)\s+/i, "").trim();
    if (place && place.length <= 20 && /^[A-Za-z .-]+$/.test(place)) {
      return /legal services/i.test(org) ? `${place} DLSA` : `${place} District Court`;
    }
  }
  const label = balanced(org.split(/,\s+/)[0]).replace(/^the\s+/i, "").trim();
  if (label.length >= 3 && label.length <= 28 && !/^(govt|government|office|o\/o)\b/i.test(label)) return label;
  return code || label;
}

/** The post as the list row names it, ready for a search title: no "Recruitment"/"Walk-in" (the title adds its own),
 *  "Gr. II" as "Grade II", no stray script or repeated codes; null when no Latin post name is left. */
function seoPost(job: JobNotification, body: string): string | null {
  const code = (job.orgShortCode || "").split(" · ")[0].trim();
  // the stored short title, as the 25 Nov titles used it; the list row's name only when that has no English post
  // (the full notice title gives "460 Fire Fighter posts", "An Opportunity", "Interview Notice")
  const latin = (s: string) => (tidy(s).replace(/\(.*?\)/g, " ").match(/[A-Za-z]{3,}/g) || [])
    .filter((w) => w !== code && !/^(advt|advertisement|notification|notice|recruitment|no)$/i.test(w)).length > 0;
  const short = tidy(seoName(job));
  let t = latin(short.startsWith(code + " ") ? short.slice(code.length + 1) : short) ? short : tidy(rowTitle(job).replace(/\s*…\s*$/, ""));
  // the post the notice itself is named for ("Recruitment to First Division Assistant and equivalent Group-C posts,
  // 2026 (RPC)"), when the stored short title is a list of its posts or cut short: KEA's 2,163-post FDA notice was
  // "KEA Accounts Assistant, Warden Recruitment 2026" (4 Dec)
  const named = (job.title || "").match(/\b[Rr]ecruitment\s+(?:to|of|for)\s+(?:the\s+)?(?:posts?\s+of\s+)?([A-Z][A-Za-z.'\s-]{3,50}?)(?=\s+and\s+(?:other\s+)?equivalent\b|\s+posts?\b|\s*[,(]|$)/);
  if (named && /,|…/.test(cleanTitle(job)) && !short.toLowerCase().startsWith(`${code} ${named[1]}`.toLowerCase())) {
    const cadre = (job.title.match(/\((KK|RPC|HK|NKK|Non-KK)\)/i) || [])[0] || "";
    t = `${named[1].trim()}${cadre ? ` ${cadre}` : ""}`;
  }
  // "(Industrial Extension Officer)" left alone in brackets after the Kannada name went
  t = t.replace(new RegExp(`^(${code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+)?\\(([^()]+)\\)$`), "$1$2");
  t = t.replace(/^\d[\d,]*\s+(vacant\s+)?/i, "").replace(/\s+(vacant\s+)?posts?$/i, "");
  t = t.replace(/\bwalk[\s-]?in(\s+interview)?s?\b/gi, " ").replace(/\b(direct\s+)?recruitment\s*(of|for|to)?\b/gi, " ")
    .replace(/\bGr\.?\s*(?=(I{1,3}|IV|V|\d)\b)/g, "Grade ").replace(/\s+-\s*\d\s*$/, "")
    // notification numbers ("662/2022") and a year at the end
    .replace(/\s*\b\d{1,4}\/20\d\d\b/g, "").replace(/\s*[-–]?\s*\b20\d\d(-\d{2,4})?\b\s*$/, "")
    // the row's grey line says these; "Full Time" is not a post ("ESIC Full Time Recruitment")
    .replace(/\b(full[- ]time\s*\/\s*part[- ]time|full[- ]time|part[- ]time)\s*/gi, "").replace(/\bcontractual\s+/gi, "")
    .replace(/\s*,?\s*\badvt\.?(\s*no\.?)?[\s/]*$/i, "").replace(/\s*,?\s*post\s+code\s*$/i, "");
  for (const name of [code, body]) {
    if (!name) continue;
    t = t.split(` at ${name}`).join("").split(` of ${name}`).join("").split(` in ${name}`).join("");
    if (t.toLowerCase().startsWith(name.toLowerCase() + " ")) t = t.slice(name.length + 1);
  }
  t = tidy(t.replace(/\s{2,}/g, " ").replace(/\s+,/g, ",").trim()).replace(/\s+(vacant\s+)?posts?$/i, "");
  // a name that names no post ("BPSC Important Notice"): the list row's name, which falls back to the posts
  if (/^(important\s+|short\s+|brief\s+)?(notice|notification|advertisement|advt\.?)$/i.test(t)) {
    t = tidy(rowTitle(job).replace(/\s*…\s*$/, ""));
  }
  t = t.replace(/\s*\+\d+\s+more$/i, "");          // "… Junior Surveyor +2 more": the page lists them
  return latin(t) && t.length >= 3 ? t : null;
}

/** Shorter forms of a post name, longest first: asides in brackets gone, the employer/place after "in"/"at" gone,
 *  fewer posts of a list ("Clerk, Stenographer, Peon" -> "Clerk, Stenographer"), "-cum-" halves kept whole. */
function shorterPosts(post: string): string[] {
  const out = [post];
  const add = (s: string) => { s = tidy(s.replace(/\s{2,}/g, " ").trim()); if (s.length >= 4 && !out.includes(s)) out.push(s); };
  // what follows the post: its group, the department or school ("Junior Research Fellow Department of Ocean Studies")
  add(post.replace(/[,\s]*\bgroup[\s-]*[a-d]\b(\s+posts?)?/gi, ""));
  for (const p of [...out]) add(p.replace(/[,\s]+(department|dept\.?|school|centre|center|division)\s+of\s+.*$/i, ""));
  for (const p of [...out]) add(p.replace(/\s*\([^()]{9,}\)/g, ""));
  for (const p of [...out]) add(p.replace(/\s*\([^()]*\)/g, ""));
  for (const p of [...out]) add(p.replace(/\s+(in|at|under|for|on)\s+(the\s+)?[A-Z].*$/, ""));
  for (const p of [...out]) {
    // "SR-Obs/Gynae" is one post: a slash between two short words joins them
    const parts = p.replace(/\b(\w{1,5})\/(\w{1,5})\b/g, "$1\u0000$2").split(/\s*(?:,|\/|;|\s&\s|\sand\s)\s*/)
      .filter(Boolean).map((x) => x.replace(/\u0000/g, "/"));
    for (let n = parts.length - 1; n >= 1; n--) add(parts.slice(0, n).join(", "));
    add(p.replace(/[\s-]+cum[\s-]+.*$/i, ""));
  }
  // last resort: what comes after "of" ("Special Judicial Magistrate of Second Class")
  for (const p of [...out]) if (/^\S+\s+\S+.*\sof\s/.test(p)) add(p.replace(/\s+of\s+.*$/i, ""));
  return out;
}

/**
 * JobPosting `title` for Google: the job itself ("Fire Fighter", "First Division Assistant"), as Google asks: no
 * body, counts, codes, years or "recruitment". 4 Dec: Google read "Karnataka State Fire and Emergency Services
 * Department – Direct recruitment to 460 Fire Fighter (Group C) posts" as the job's title.
 */
export function jobPostingTitle(job: JobNotification): string {
  const clean = (s: string) => tidy(englishName(s)
    .replace(/\s*\((?:KK|RPC|HK|NKK|Non-KK)\)/gi, "")                               // the cadre: the page says it
    .replace(/(?<=\S)[,\s]*\(?\bgroup[\s-]*[a-d]\b\)?(?:\s+posts?)?/gi, "")           // "(Group C)", ", Group-C posts"
    .replace(/^\d[\d,]*\s+(?:vacant\s+)?/i, "").replace(/\s+(?:vacant\s+)?posts?\b(?=\s*$|,)/gi, "")
    .replace(/[,\s–-]*\b20\d\d(?:-\d{2,4})?\b/g, "")
    // terms of the engagement, not the job ("Driver on Hire basis", "Law Clerks (temporary engagement)")
    .replace(/\s+on\s+(?:a\s+)?(?:purely\s+)?[\w-]+(?:\s+[\w-]+)?\s+basis\b/gi, "")
    .replace(/\s*\([^()]*\b(?:engagement|basis|notification|advertisement)\b[^()]*\)/gi, "")
    .replace(/\s{2,}/g, " ").trim());
  // the notice's own post names when it lists one to three (the stored short title is often cut: "Deputy
  // Commissioner of Endowments in A.P. Charitable…")
  const names = [...new Set((job.posts || []).map((p) => clean(p.postName || "")).filter((n) => n.length >= 3))];
  const candidates = [
    names.length >= 1 && names.length <= 3 ? names.join(", ") : "",
    clean(seoPost(job, seoBody(job)) || ""),
    clean(rowTitle(job).replace(/\s*…\s*$/, "")),
    names.length > 3 ? `${names.slice(0, 3).join(", ")} and more` : "",
  ];
  // the notice's wording, not a job ("Engagement on basis", "Detailed advertisement for selection")
  const NOT_A_JOB = /\b(advertisement|engagement|notification|notice|selection|drive|recruitment)\b|\bthe year\b|^(at|in|of|for|on|the)\b|^graduate-level$/i;
  return candidates.find((t) => t.length >= 3 && t.length <= 90 && !NOT_A_JOB.test(t)) || job.title;
}

/** The employer for Google: the department an exam body recruits for ("Karnataka Examinations Authority (for
 *  Department of Industries and Commerce)" -> "Department of Industries and Commerce, Government of Karnataka"),
 *  else the organisation as the notice names it. People search the department ("karnataka fire department
 *  recruitment", "department of industries and commerce karnataka recruitment"). */
export function hiringOrganization(job: JobNotification): string {
  const org = (job.organization || "").trim();
  const forDept = org.match(/\(\s*for\s+(?:the\s+)?([^()]{4,120})\)/i);
  if (!forDept) return org;
  const dept = forDept[1].trim();
  const state = job.isCentral || job.stateSlug === "central" ? "" : getStateBySlug(job.stateSlug)?.name || "";
  return state && !new RegExp(state, "i").test(dept) ? `${dept}, Government of ${state}` : dept;
}

/** What the search title and the page heading are made of: the post (with the searched short form when there is
 *  one), "Recruitment" or "Notification", the year, and the ways to name it with its body and state. */
/**
 * "Lecturers in various subjects in Kalyana-Karnataka" -> "Lecturers in Kalyana-Karnataka" (11 Dec critique: headings
 * read "UKSSSC Uniformed constables (Samuh 'ga') in various Recruitment 2026"). "Various" adds nothing a reader or a
 * search uses; the words after it (subjects, departments, municipalities) go with it, a place after them stays.
 */
function dropVarious(post: string): string {
  const out = post
    .replace(/\s*\([^()]*\bvarious\b[^()]*\)/gi, "")
    .replace(/\s*,?\s*\b(?:in|for|under|of|from|belonging\s+to)\s+(?:the\s+)?various\b(?:\s+(?!(?:in|at|for|under)\b)[\w.'-]+){0,2}/gi, "")
    .replace(/\s*,\s*various\s+[\w.'-]+/gi, "")
    .replace(/^\s*various\s+/i, "")
    .replace(/\s+for\s+filling\s+up(?:\s+of)?(?=\s*$)/i, "");
  const t = tidy(out.replace(/\s{2,}/g, " ").trim());
  return t.length >= 4 ? t : post;
}

function titleParts(job: JobNotification) {
  const body = seoBody(job);
  const code = (job.orgShortCode || "").split(" · ")[0].trim();
  let post = seoPost(job, body);
  if (!post) return null;
  post = dropVarious(post);
  // a year inside the name ("First Division Assistant, 2026 (KK)") goes to its place after "Recruitment"
  const inner = post.match(/,?\s+(20\d\d(?:-\d{2,4})?)(?=\s*\(|\s*$)/);
  if (inner) post = tidy(post.replace(inner[0], "").replace(/\s{2,}/g, " ").trim());
  // the year the notice's name prints ("2027", "2026-27"); none added when the post keeps one ("Exam-2026 in CAPFs")
  const printed = (tidy(seoName(job)).match(/(?<![/\d])\b20\d\d(-\d{2,4})?\b/) || [])[0];
  const year = /\b20\d\d\b/.test(post) ? "" : inner?.[1] || printed || jobYear(job);
  const state = job.isCentral || job.stateSlug === "central" ? "" : getStateBySlug(job.stateSlug)?.name || "";
  const exam = /\bexam(ination)?s?\b/i.test(post);
  const kind = exam ? "Notification" : "Recruitment";
  const names = (p: string) => {
    // "Kerala Police Police Constable": the body's last word is not said twice
    const lastWord = body.split(" ").pop() || "";
    const joined = body && p.toLowerCase().startsWith(lastWord.toLowerCase() + " ") && body.includes(" ") ? `${body}${p.slice(lastWord.length)}` : `${body} ${p}`;
    // as whole words: "ESI" is inside "Resident"
    const has = (t: string, w: string) => new RegExp(`(^|[^A-Za-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z])`, "i").test(t);
    const bodyPost = body && !has(p, body) ? joined : p;
    const withState = state && !has(bodyPost, state) ? `${state} ${bodyPost}` : bodyPost;
    // a long body name ("Kerala State Housing Board") gives way to its code when nothing else fits
    const codePost = code && code !== body && body.length > code.length && !has(p, code) ? `${code} ${p}` : bodyPost;
    return [withState, bodyPost, codePost];
  };
  // the short form people search beside the name ("KEA FDA recruitment"), when there is room
  const abbr = SHORT_FORMS.find(([re, a]) => re.test(post as string) && !new RegExp(`\\b${a}\\b`).test(post as string));
  // not before a bracket of its own ("Junior Engineer (Civil)" stays), except the KK/RPC cadre
  const abbrFits = abbr && !new RegExp(`${abbr[0].source}\\s*\\((?!KK|RPC|HK|NKK|Non-KK)`, "i").test(post);
  const withAbbr = abbr && abbrFits ? post.replace(abbr[0], (m) => `${m} (${abbr[1]})`) : "";
  return { post, withAbbr, kind, year, names };
}

/**
 * The job page's heading (4 Dec, owner's choice): the name people search, as in the search title but without the
 * state, posts and last date the page shows beside it: "KEA First Division Assistant (FDA) (RPC) Recruitment 2026".
 * The notice's own title is printed under it. A notice with no English post name keeps its own title.
 */
export function jobHeading(job: JobNotification): string {
  const parts = titleParts(job);
  if (!parts) return job.title;
  const { post, withAbbr, kind, year, names } = parts;
  // the cadre said in words at the end: "… (FDA) Recruitment 2026 – Rest of Karnataka (RPC)", not "(FDA) (RPC) …"
  // else the notice's own words, advert number or KEA page (22 Dec, owner: the KK round of KEA's Fire Fighter, titled
  // "… in Kalyana Karnataka region", had the same heading as the 460-post RPC round)
  // Not when the name already says its region, nor for a notice of both rounds ("(KK and RPC)", "non-KK").
  const said = /\b(?:KK|RPC|NKK)\b|kalyana[\s-]*karnataka|hyderabad[\s-]*karnataka|residual\s+parent|rest\s+of\s+karnataka/i;
  const both = /\bKK\b[^.]*\bRPC\b|\bRPC\b[^.]*\bKK\b|non[\s-]*KK|\bNKK\b/i;
  const cadre = (post.match(/\((KK|RPC)\)/i) || [])[1]?.toUpperCase()
    || (job.stateSlug === "karnataka" && !said.test(post) && !both.test(job.title) ? noticeArea(job)?.code : undefined);
  const strip = (p: string) => (cadre ? tidy(p.replace(/\s*\((?:KK|RPC)\)/gi, "")) : p);
  const area = cadre === "KK" ? " – Kalyana Karnataka (KK)" : cadre === "RPC" ? " – Rest of Karnataka (RPC)" : "";
  const forms = (withAbbr ? [withAbbr, ...shorterPosts(post)] : shorterPosts(post)).map(strip);
  // a post offered as an expression of interest, with no application details yet (KERS, 22 Dec, owner's choice)
  const eoi = /expression of interest/i.test(job.title) && !/expression of interest/i.test(post) ? " (Expression of Interest)" : "";
  const make = (p: string) => `${names(p)[1]} ${kind}${year ? ` ${year}` : ""}${area}${eoi}`;
  return forms.map(make).find((t) => t.length <= 110 + eoi.length) || make(forms[forms.length - 1]);
}

/** Search title of a job page, e.g. "Karnataka KEA Fire Fighter Recruitment 2026: 460 Posts, Last Date 22 Dec". */
export function jobSeoTitle(job: JobNotification): string {
  const parts = titleParts(job);
  if (!parts) return jobSeoTitleOld(job);
  const { post, withAbbr, kind, year, names } = parts;
  const posts = job.totalVacancies ? `${job.totalVacancies.toLocaleString("en-IN")} Post${job.totalVacancies === 1 ? "" : "s"}` : "";
  const open = !isJobApplicationClosed(job);
  const last = job.applicationEndDate && open ? `${job.isWalkIn ? "Walk-in" : "Last Date"} ${dayMon(job.applicationEndDate)}` : "";
  const tails = (last ? [[posts, last], [last]] : [[posts], []]).map((f) => f.filter(Boolean)).map((f) => (f.length ? `: ${f.join(", ")}` : ""));
  const forms = withAbbr ? [withAbbr, ...shorterPosts(post)] : shorterPosts(post);
  // the posts count goes before the state; the state before the post's own words
  for (const p of forms) {
    for (const n of names(p)) {
      for (const tail of tails) {
        const t = `${n} ${kind}${year ? ` ${year}` : ""}${tail}`;
        // the short form's few extra characters are worth it ("KEA First Division Assistant (FDA) (KK) …")
        const hasShort = p === withAbbr || SHORT_FORMS.some(([, a]) => p.includes(`(${a})`));
        if (t.length <= SEO_TITLE_MAX + (hasShort ? 5 : 0)) return t;
      }
    }
  }
  // still long: the shortest form whole, a little over (Google reads all of it and shows "…"; a name cut inside a
  // phrase, "KEA Assistant Public", says less than one that runs on)
  return `${names(forms[forms.length - 1])[1]} ${kind}${year ? ` ${year}` : ""}${tails[tails.length - 1]}`;
}

/** The 25 Nov titles, for a notice whose post has no English name ("KEA ಜವಳಿ ತನಿಖಾಧಿಕಾರಿ"). */
function jobSeoTitleOld(job: JobNotification): string {
  const code = (job.orgShortCode || "").split(" · ")[0].trim();
  let base = tidy(seoName(job).replace(/\s*\+\d+\s+more\b/i, "")).replace(/[\s,;:]+$/, "");
  // no name left at all, in any script ("UKSSSC , +3 more"): the code alone. A Hindi or Kannada name stays: it is
  // what people search in that language
  if (code && !/\p{L}{2,}/u.test(base.replace(code, ""))) base = code;
  const year = jobYear(job);
  const kind = /recruitment|notification|walk[\s-]?in/i.test(base) ? "" : job.isWalkIn ? " Walk-in" : " Recruitment";
  const withYear = (t: string) => (/\b20\d\d\b/.test(base) ? t : `${t} ${year}`);
  const posts = job.totalVacancies ? `${job.totalVacancies.toLocaleString("en-IN")} Post${job.totalVacancies === 1 ? "" : "s"}` : "";
  const last = job.applicationEndDate && !isJobApplicationClosed(job)
    ? `${job.isWalkIn ? "Walk-in" : "Last Date"} ${dayMon(job.applicationEndDate)}` : "";
  const join = (t: string, f: string[]) => (f.filter(Boolean).length ? `${t}: ${f.filter(Boolean).join(", ")}` : t);
  const whole = last
    ? [join(withYear(base + kind), [posts, last]), join(withYear(base), [posts, last]), join(withYear(base), [last])]
    : [join(withYear(base + kind), [posts]), join(withYear(base), [posts]), withYear(base + kind), withYear(base)];
  const fit = whole.find((c) => c.length <= TITLE_MAX);
  if (fit) return fit;
  // the name cut at a word so that the tail stays whole: posts and last date, else the last date alone
  const cut = (room: number) => {
    if (base.length <= room) return base;
    const s = base.slice(0, room);
    return tidy(s.slice(0, Math.max(s.lastIndexOf(" "), 16)));
  };
  const tails = last ? [join(withYear(""), [posts, last]), join(withYear(""), [last])] : [join(withYear(""), [posts]), withYear("")];
  for (const tail of tails) {
    if (TITLE_MAX - tail.length >= 40) return `${cut(TITLE_MAX - tail.length)}${tail}`;
  }
  return `${cut(Math.max(30, TITLE_MAX - tails[tails.length - 1].length))}${tails[tails.length - 1]}`;
}

/** The body as people know it: its name up to the first comma ("Ministry of Finance, Department of Revenue, …" ->
 *  "Ministry of Finance"; "Bharat Heavy Electricals Limited (BHEL), Power Sector …" -> "… (BHEL)"). */
function orgLabel(job: JobNotification): string {
  const first = balanced((job.organization || "").split(/,\s+/)[0]).trim();
  return first.length >= 3 ? first : job.organization;
}

const DESC_MAX = 155;

/** Search description, kept to ~155 characters so Google does not cut it: the post and the body, posts and last date,
 *  who can apply; the closing line only when there is room. 25 Nov: 246 of 838 ran past 160, the body's full name
 *  and address first. */
export function jobSeoDescription(job: JobNotification): string {
  const posts = job.totalVacancies
    ? `${job.totalVacancies.toLocaleString("en-IN")} post${job.totalVacancies === 1 ? "" : "s"}`
    : "";
  const last = job.applicationEndDate
    ? isJobApplicationClosed(job)
      ? `applications closed on ${dayMon(job.applicationEndDate)} ${job.applicationEndDate.slice(0, 4)}`
      : `${job.isWalkIn ? "walk-in on" : "last date"} ${dayMon(job.applicationEndDate)} ${job.applicationEndDate.slice(0, 4)}`
    : "";
  const org = orgLabel(job);
  const name = tidy(seoName(job));
  const who = name.toLowerCase().includes(org.toLowerCase()) ? name : `${name}, ${org}`;
  const facts = [posts, last].filter(Boolean).join(", ");
  const qual = qualificationLabel(job) || "";
  const age = job.ageKnown !== false && job.maxAge > 0 ? formatAgeRange(job, "years").replace(/^Up to/, "up to") : "";
  const elig = (q: string, a: string) => ([q, a && `age ${a}`].filter(Boolean).length
    ? ` Eligibility: ${[q, a && `age ${a}`].filter(Boolean).join(", ")}.` : "");
  // "how to apply" is searched with notices (4 Dec, Search Console); not "online": walk-ins and posted forms exist
  const tails = [" Fee, selection process, how to apply and the official notification.", " Fee, how to apply and the official notification.",
    " Fee and the official notification.", ""];
  const lead = (w: string) => (facts ? `${w}: ${facts}.` : `${w}.`);
  for (const [w, e] of [[who, elig(qual, age)], [who, elig(qual, "")], [name, elig(qual, age)], [name, elig(qual, "")], [name, ""]]) {
    for (const t of tails) {
      const d = lead(w) + e + t;
      if (d.length <= DESC_MAX) return d;
    }
  }
  // a very long name: cut at a word, the facts kept
  const room = DESC_MAX - (facts ? facts.length + 3 : 1);
  const cut = tidy(name.slice(0, room).slice(0, Math.max(name.slice(0, room).lastIndexOf(" "), 20)));
  return lead(cut);
}

/** Pay range from the stated pay ("37,640 – 1,15,500"), or null when it cannot be read safely (see lib/pay.ts). */
export function salaryRange(job: JobNotification): PayRange | null {
  return payRange(job.salary);
}

