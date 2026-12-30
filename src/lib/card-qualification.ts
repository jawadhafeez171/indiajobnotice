import type { JobNotification } from "@/data/jobs";
import { LEVELS, diplomaOrBE, levelOf, proInter } from "@/components/jobs/JobListCard";

// named degrees for the share card, as printed short forms; case-sensitive where the short form is a word ("BE")
const DEGREES: [RegExp, string][] = [
  [/\bMBBS\b/i, "MBBS"],
  [/\bBDS\b/, "BDS"],
  [/\b(?:MD|M\.D\.)(?=[\s/,)]|$)|\bDNB\b/, "MD/MS"],
  [/\bB\.?\s?Sc\.?\s*\(?\s*Nursing|\bBSc\s*Nursing/i, "B.Sc Nursing"],
  [/\bGNM\b/, "GNM"],
  [/\bANM\b/, "ANM"],
  [/\bB\.\s?E\b|\bBE\s*\/|\bB\.?\s?Tech\b|bachelor of (?:engineering|technology)/i, "B.E./B.Tech"],
  [/\bM\.\s?E\b|\bM\.?\s?Tech\b|master of (?:engineering|technology)/i, "M.E./M.Tech"],
  [/\bBCA\b|bachelor of computer applications?/i, "BCA"],
  [/\bMCA\b|master of computer applications?/i, "MCA"],
  [/\bM\.?\s?Com\b|(?:PG|post[\s-]?graduate|master'?s?)\s+degree\s+in\s+commerce/i, "M.Com"],
  [/\bMBA\b|\bPGDM\b/, "MBA"],
  [/\bD\.?\s?Pharm/i, "D.Pharm"],
  [/\bB\.?\s?Pharm/i, "B.Pharm"],
  [/\bM\.?\s?Pharm/i, "M.Pharm"],
  [/\bB\.?\s?V\.?\s?Sc/i, "B.V.Sc"],
  [/\bB\.?\s?Ed\b/, "B.Ed"],
  [/\bLL\.?\s?B\b|law degree/i, "LLB"],
  [/\bLL\.?\s?M\b/, "LLM"],
  [/chartered accountan/i, "CA"],
];
const LEVEL_ORDER = LEVELS.map(([, label]) => label);

/**
 * "Who can apply" on the share card (11 Dec, owner's choice): one notice, one box.
 * - one post, or all posts alike: that level ("12th") or its printed degrees ("B.E./B.Tech, BCA or MCA": any one)
 * - posts that differ: their levels/degrees per post, lowest level first ("10th · 12th · Graduate"); more than three
 *   levels as a range ("8th to Postgraduate"), more than three with degrees as the two most asked + "+N more".
 * byPost: the label says "Qualification (by post)" so three levels are not read as all three needed.
 * null when nothing printed is recognised (the card leaves the box off).
 */
export function cardQualification(job: JobNotification, room = 34): { value: string; byPost: boolean } | null {
  const texts = (job.posts?.length ? job.posts.map((p) => p.qualification) : job.qualifications)
    .filter((t): t is string => !!t && t !== "See notification");
  if (!texts.length) return null;
  const per = texts.map((t) => {
    let names = DEGREES.filter(([re]) => re.test(t)).map(([, n]) => n);
    if (diplomaOrBE(t)) names = ["Diploma", ...names];
    // the intermediate of CA / CMA offered instead of a degree (KCOMMF): named, never read as Class 12
    const inter = proInter(t);
    if (inter && names.length) names = [...names, inter];
    // an MD/MS is always after an MBBS: naming both would read as either one
    if (names.includes("MD/MS")) names = names.filter((n) => n !== "MBBS");
    // a B.Ed is on top of a degree ("Master's degree with B.Ed"): keep the degree's level with it
    if (names.length === 1 && names[0] === "B.Ed") {
      const level = levelOf(t.replace(/\bB\.?\s?Ed\b\.?/g, " "));
      if (level) return [`${level} + B.Ed`];
    }
    const level = names.length ? null : levelOf(t);
    return names.length ? names : level ? [level] : [];
  });
  const known = per.filter((n) => n.length);
  if (!known.length) return null;
  const alike = known.every((n) => n.join("|") === known[0].join("|"));
  if (alike) {
    const n = known[0];
    // "or" only when the notice itself offers a choice ("B.E./B.Tech/BCA/MCA", "BCA or MCA"); else a plain list
    const choice = texts.some((t) => /\bor\b|\//i.test(t));
    if (n.length > 3 && n.join(", ").length > room) return { byPost: false, value: `${n.slice(0, 2).join(", ")} +${n.length - 2} more` };
    return { byPost: false, value: n.length > 1 && choice ? `${n.slice(0, -1).join(", ")} or ${n[n.length - 1]}` : n.join(", ") };
  }
  const count = new Map<string, number>();
  for (const n of known) for (const x of n) count.set(x, (count.get(x) || 0) + 1);
  const all = [...count.keys()];
  const levels = all.filter((x) => LEVEL_ORDER.includes(x)).sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
  const degrees = all.filter((x) => !LEVEL_ORDER.includes(x)).sort((a, b) => count.get(b)! - count.get(a)!);
  // all of them when they fit the box (room: characters on two lines), else the summary below
  const every = [...levels, ...degrees].join(" · ");
  if (all.length <= 3 || every.length <= room) return { byPost: true, value: every };
  if (!degrees.length) return { byPost: true, value: `${levels[0]} to ${levels[levels.length - 1]}` };
  const top = [...all].sort((a, b) => count.get(b)! - count.get(a)!).slice(0, 2);
  return { byPost: true, value: `${top.join(" · ")} +${all.length - 2} more` };
}
