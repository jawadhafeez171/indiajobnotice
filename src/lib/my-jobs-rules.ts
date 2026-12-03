// "My jobs" (3 Dec, owner's plan, phase 1): a visitor's profile checked against each open notice's own facts.
// Pure functions with no site imports, so they can be checked with plain Node. Nothing is assumed: a fact the
// notice does not print gives "check", never "eligible" or "not eligible".

export type Category = "general" | "ews" | "obc" | "cat1" | "sc" | "st";
export type QualLevel =
  | "8th" | "10th" | "ITI" | "12th" | "Diploma" | "Graduate" | "B.E./B.Tech" | "MBBS" | "Nursing" | "Law degree"
  | "Postgraduate" | "PhD";

export interface Profile {
  dob: string;              // YYYY-MM-DD, "" = not given
  category: Category | "";
  state: string;            // state slug, "" = not given
  qual: QualLevel | "";
  woman: boolean;
  pwbd: boolean;
  exServiceman: boolean;
  /** "mine": my state + central; "all": every state */
  scope: "mine" | "all";
}

/** One open notice, as much as the dashboard needs (built on the server from the published notice). */
export interface DashJob {
  id: string;
  href: string;
  code: string;
  title: string;
  place: string;           // "Central", "Karnataka"
  placeSlug: string;       // "central", "karnataka"
  posts: number;
  lastDate: string;        // "" = none printed
  opens: string;           // applications open on (only when the notice gives it and it is ahead), else ""
  feeLastDate: string;
  walkIn: boolean;
  publishedAt: string;     // "YYYY-MM-DD HH:MM..." or ""
  asOn: string;            // date age is counted on, "" = not printed
  limits: { category: string; min: number; max: number }[];
  minAge: number;
  maxAge: number;
  ageKnown: boolean;
  relaxations: { category: string; years: number }[];
  /** qualification level as the lists show it: "Graduate", "10th–Graduate", "Varies by post", "MBBS", null */
  qual: string | null;
  fees: { category: string; amount: number | null }[];
  feeText: string;
  domicile: string;
  language: string;
  exams: { stage: string; date: string; tentative: boolean }[];
}

export type Verdict = "eligible" | "check" | "no";
export interface Reason { verdict: Verdict; text: string }

// ---- categories as printed ("OBC (NCL)", "2A, 2B, 3A, 3B", "SC/ST/Cat-1", "सामान्य (अनारक्षित)", "ಪ್ರವರ್ಗ-1"...)

const GROUP_WORDS: Record<string, RegExp> = {
  general: /\b(gen(eral)?|ur|unreserved|gm|open|oc|all other categor\w*|other categor\w*)\b|ಸಾಮಾನ್ಯ|सामान्य|अनारक्षित/i,
  ews: /\bews\b|economically weaker/i,
  obc: /\b(obc|mobc|bc|ebc|sebc|backward)\b|\b[23]\s*-?\s*[ab]\b|\b(ii|iii)\s*-?\s*[ab]\b|पिछड़ा|ಪ್ರವರ್ಗ\s*-?\s*(2|3|ii|iii)|ಹಿಂದುಳಿದ/i,
  cat1: /\b(cat(egory)?|pravarga)\s*-?\s*(1|i)\b|ಪ್ರವರ್ಗ\s*-?\s*(1|i)\b|ಪ್ರವರ್ಗ-1|ಪ್ರವರ್ಗ-I/i,
  sc: /\bsc\b|scheduled caste|अनुसूचित जाति|ಪರಿಶಿಷ್ಟ ಜಾತಿ/i,
  st: /\bst\b|scheduled tribe|अनुसूचित जनजाति|ಪರಿಶಿಷ್ಟ ಪಂಗಡ/i,
};
const PWBD = /pwbd|\bpwd\b|\bph\b|disab|divyang|ವಿಶೇಷ\s*ಚೇತನ|ಅಂಗವಿಕಲ|दिव्यांग/i;
const EXS = /ex-?\s*s(er)?v|ex-?servicem|ಮಾಜಿ\s*ಸೈನಿಕ|भूतपूर्व सैनिक/i;
const WOMEN = /\b(women|woman|female|ladies)\b|महिला|ಮಹಿಳೆ/i;
const MEN = /\b(men|male)\b|पुरूष|पुरुष/i;
// a row only for people we cannot tell from the profile (employees, widows, sportspersons...)
const OTHER_GROUP = /employee|in-?service|widow|divorc|sport|orphan|freedom fighter|provisional hands|advocate|departmental|minorit|ವಿಧವೆ|ಜೀತ|esic candidates/i;

const ALL_ROW = /^(|all|all candidates|everyone|all categories|all posts)$/i;

/** Does a printed category row apply to this visitor? "yes", "no", or "unknown" (a group we can't tell). */
export function rowApplies(printed: string, p: Profile): "yes" | "no" | "unknown" {
  const c = printed.trim();
  if (ALL_ROW.test(c)) return "yes";
  if (OTHER_GROUP.test(c)) return "unknown";
  if (PWBD.test(c) && !p.pwbd) return "no";
  if (EXS.test(c) && !p.exServiceman) return "no";
  if (WOMEN.test(c) && !MEN.test(c) && !p.woman) return "no";
  if (MEN.test(c) && !WOMEN.test(c) && p.woman) return "no";
  const named = Object.entries(GROUP_WORDS).filter(([, re]) => re.test(c)).map(([g]) => g);
  if (!named.length) {
    // "PwBD", "Ex-servicemen", "Women" alone: the visitor is one of them (checked above)
    if (PWBD.test(c) || EXS.test(c) || WOMEN.test(c) || MEN.test(c)) return "yes";
    return "unknown";
  }
  if (!p.category) return "unknown";
  if (named.includes(p.category)) return "yes";
  // EWS candidates come under the general row when the notice prints no EWS row of its own
  if (p.category === "ews" && named.includes("general")) return "yes";
  return "no";
}

// ---- age

export function ageOn(dob: string, on: string): { years: number; months: number } | null {
  if (!dob || !on || dob >= on) return null;
  const [y1, m1, d1] = dob.split("-").map(Number);
  const [y2, m2, d2] = on.split("-").map(Number);
  let years = y2 - y1, months = m2 - m1;
  if (d2 < d1) months -= 1;
  if (months < 0) { years -= 1; months += 12; }
  return { years, months };
}

export function ageReason(job: DashJob, p: Profile): Reason {
  if (!p.dob) return { verdict: "check", text: "Add your date of birth to check the age limit" };
  const on = job.asOn || job.lastDate;
  const age = on ? ageOn(p.dob, on) : null;
  if (!age) return { verdict: "check", text: "Age: the notice gives no date to count age on" };
  const onText = job.asOn ? `on ${fmt(job.asOn)}` : `on the last date, ${fmt(job.lastDate)}`;
  const yearsText = `${age.years} years${age.months ? ` ${age.months} months` : ""}`;
  const exact = age.years + age.months / 12;
  const limits = job.limits.filter((l) => l.max > 0);
  if (limits.length) {
    const isGeneralRow = (c: string) => GROUP_WORDS.general.test(c) && !PWBD.test(c) && !EXS.test(c)
      && !Object.entries(GROUP_WORDS).some(([g, re]) => g !== "general" && g !== "ews" && re.test(c));
    const reserved = p.category !== "" && p.category !== "general" && p.category !== "ews";
    // a reserved candidate can always apply within the general limit (the higher one is theirs when printed)
    const mine = limits.filter((l) => rowApplies(l.category, p) === "yes"
      || (reserved && isGeneralRow(l.category) && rowApplies(l.category, { ...p, category: "general" }) === "yes"));
    const ownRow = limits.some((l) => !isGeneralRow(l.category) && !ALL_ROW.test(l.category.trim()) && rowApplies(l.category, p) === "yes");
    const unknown = limits.some((l) => rowApplies(l.category, p) === "unknown") || (reserved && !ownRow);
    if (!mine.length) return { verdict: "check", text: `Age ${yearsText} ${onText}: find the limit for your category in the notice` };
    const min = Math.min(...mine.map((l) => l.min || 0));
    // the most favourable printed row that applies (a PwBD or category row is higher than the general one)
    let max = Math.max(...mine.map((l) => l.max));
    let extra = "";
    // a printed relaxation for the visitor, when only an all-candidates / general row matched
    const onlyGeneral = !ownRow;
    if (onlyGeneral && p.category && p.category !== "general") {
      const rel = job.relaxations.filter((r) => rowApplies(r.category, { ...p, pwbd: false, exServiceman: false }) === "yes"
        && !ALL_ROW.test(r.category.trim()));
      const best = Math.max(0, ...rel.map((r) => r.years));
      if (best > 0 && best <= 15) { max += best; extra = ` (${max - best} + ${best} printed for your category)`; }
    }
    if (exact < min) return { verdict: "no", text: `Under the minimum age of ${min} (you are ${yearsText} ${onText})` };
    if (age.years > max) {
      return (unknown && !extra) || p.pwbd || p.exServiceman
        ? { verdict: "check", text: `Over the limit of ${max}${extra} ${onText}; check the relaxation for your category in the notice` }
        : { verdict: "no", text: `Over the age limit of ${max}${extra} (you are ${yearsText} ${onText})` };
    }
    return { verdict: "eligible", text: `Age fits: ${yearsText} ${onText}, limit ${min ? `${min}–` : "up to "}${max}${extra}` };
  }
  if (job.ageKnown && job.maxAge > 0) {
    if (job.minAge && exact < job.minAge) return { verdict: "no", text: `Under the minimum age of ${job.minAge}` };
    if (age.years <= job.maxAge) return { verdict: "check", text: `Age may fit: up to ${job.maxAge} read from the notice; check your category's limit` };
    return { verdict: "check", text: `Over ${job.maxAge}, the limit read from the notice; check relaxations for your category` };
  }
  return { verdict: "check", text: "Age limit: see the notice" };
}

// ---- qualification

const LADDER: Record<string, number> = { "8th": 0, "10th": 1, "12th": 2, Graduate: 3, Postgraduate: 4, PhD: 5 };
/** where a visitor's highest qualification sits on the school-to-degree ladder */
const ON_LADDER: Record<QualLevel, number> = {
  "8th": 0, "10th": 1, ITI: 1, "12th": 2, Diploma: 2, Graduate: 3, "B.E./B.Tech": 3, MBBS: 3, Nursing: 3,
  "Law degree": 3, Postgraduate: 4, PhD: 5,
};
const SPECIFIC = new Set(["MBBS", "B.E./B.Tech", "Nursing", "Law degree"]);

export function qualReason(job: DashJob, p: Profile): Reason {
  const need = job.qual;
  if (!p.qual) return { verdict: "check", text: "Add your qualification to check it" };
  if (!need) return { verdict: "check", text: "Qualification: see the notice" };
  if (need === "Varies by post") return { verdict: "check", text: "Qualification varies by post: check the post list" };
  const range = need.split("–");
  if (range.length === 2) {
    const lo = LADDER[range[0]] ?? null;
    if (lo !== null && ON_LADDER[p.qual] >= lo) return { verdict: "check", text: `Posts need ${need}: some may fit your ${p.qual}` };
    if (lo !== null) return { verdict: "no", text: `Posts need at least ${range[0]}` };
    return { verdict: "check", text: `Posts need ${need}: check the post list` };
  }
  if (SPECIFIC.has(need)) {
    if (p.qual === need) return { verdict: "eligible", text: `Needs ${need}: you have it` };
    if (p.qual === "Postgraduate" || p.qual === "PhD") return { verdict: "check", text: `Needs ${need}: check the notice` };
    return { verdict: "no", text: `Needs ${need}` };
  }
  if (need === "ITI") {
    if (p.qual === "ITI") return { verdict: "eligible", text: "Needs ITI: you have it" };
    return { verdict: "check", text: "Needs an ITI certificate: check the trade in the notice" };
  }
  if (need === "Diploma") {
    if (p.qual === "Diploma") return { verdict: "eligible", text: "Needs a diploma: check the subject" };
    if (p.qual === "B.E./B.Tech") return { verdict: "check", text: "Needs a diploma: some notices accept a degree" };
    return { verdict: ON_LADDER[p.qual] >= 3 ? "check" : "no", text: "Needs a diploma in the subject" };
  }
  const lvl = LADDER[need];
  if (lvl === undefined) return { verdict: "check", text: `Needs ${need}: check the notice` };
  if (ON_LADDER[p.qual] >= lvl) {
    return lvl >= 3
      ? { verdict: "eligible", text: `Needs ${need === "Graduate" ? "a degree" : need}: check the subject asked for` }
      : { verdict: "eligible", text: `Needs ${need} pass: you have ${p.qual}` };
  }
  return { verdict: "no", text: `Needs ${need}${lvl <= 2 ? " pass" : ""}` };
}

// ---- residence and language (state jobs of another state): shown as printed, never a "no"

export function stateReasons(job: DashJob, p: Profile): Reason[] {
  if (job.placeSlug === "central") return [];
  const out: Reason[] = [];
  const other = p.state && p.state !== job.placeSlug;
  if (job.domicile && (other || !p.state)) out.push({ verdict: "check", text: `Residence rule: ${job.domicile}` });
  if (job.language && (other || !p.state)) out.push({ verdict: "check", text: `Language: ${job.language}` });
  return out;
}

// ---- fee

/** The fee the visitor pays, from the notice's fee table: the lowest amount among rows that apply. */
export function feeFor(job: DashJob, p: Profile): string | null {
  const rows = job.fees.filter((f) => rowApplies(f.category, p) === "yes");
  const amounts = rows.map((f) => f.amount).filter((a): a is number => a !== null);
  if (amounts.length) {
    const a = Math.min(...amounts);
    return a === 0 ? "No fee" : `₹${a.toLocaleString("en-IN")}`;
  }
  return null;
}

// ---- all together

// a post named for women ("Women Supervisor", "Mahila Constable"); a department's name is not a post
const FOR_WOMEN = /\b(women|woman|female|mahila|ladies|lady)\b|महिला|ಮಹಿಳಾ/i;
export function genderReasons(job: DashJob, p: Profile): Reason[] {
  const title = job.title.replace(/women\s*(and|&)\s*child\s*development/gi, " ");
  // "Constable (Men and Women)" names both: open to men too ("\bmen\b" does not match inside "women")
  if (!p.woman && FOR_WOMEN.test(title) && !/\b(men|male)\b|पुरुष|पुरूष/i.test(title)) {
    return [{ verdict: "check", text: "The post's name says women: it may be for women only" }];
  }
  return [];
}

export function judge(job: DashJob, p: Profile): { verdict: Verdict; reasons: Reason[] } {
  const reasons = [ageReason(job, p), qualReason(job, p), ...stateReasons(job, p), ...genderReasons(job, p)];
  const verdict: Verdict = reasons.some((r) => r.verdict === "no") ? "no"
    : reasons.every((r) => r.verdict === "eligible") ? "eligible" : "check";
  return { verdict, reasons };
}

export function daysLeft(date: string, today: string): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function fmt(d: string): string {
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return y && m && day ? `${String(day).padStart(2, "0")} ${MONTHS[m - 1]} ${y}` : d;
}
