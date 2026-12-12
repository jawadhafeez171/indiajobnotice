"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { JobNotification, calculateAgeAtDate } from "@/data/jobs";
import { formatDate } from "@/lib/utils";

type Limit = NonNullable<JobNotification["ageLimits"]>[number];

const months = (y: number, m: number) => y * 12 + m;
const say = (total: number) => {
  const y = Math.floor(total / 12), m = total % 12;
  return [y && `${y} year${y === 1 ? "" : "s"}`, m && `${m} month${m === 1 ? "" : "s"}`].filter(Boolean).join(" ") || "less than a month";
};

/**
 * Date of birth -> age on the notice's own reckoning date -> within the printed limit for the chosen
 * post and category or not. Shown only when the notice gives both (nothing is assumed).
 */
type Relaxation = { category: string; years: number };

/**
 * A long post name cut at a word inside the closed select, with its limit when the post has only one ("उत्तराखण्ड आरक्षी
 * जनपदीय… (18–25)"), so the choices still differ at 360 px (12 Dec critique, round 10); the full name is shown under it.
 */
function postLabel(post: string, limits: Limit[]): string {
  if (!post) return "All posts";
  // every option with its limit when the post has one, short names too (12 Dec critique, round 11: 3 of 7 had it)
  const own = limits.filter((l) => l.post === post);
  const one = own.length === 1 ? own[0] : null;
  const limit = one ? ` (${one.min ? `${one.min}–` : "up to "}${one.max})` : "";
  if (post.length <= 28) return `${post}${limit}`;
  let cut = post.slice(0, 22);
  const sp = cut.lastIndexOf(" ");
  if (sp > 10) cut = cut.slice(0, sp);
  cut = cut.replace(/[\s,;:(\/-]+$/, "");
  return `${cut}…${limit}`;
}

const CATEGORY_WORDS = /\b(SC|ST|OBC|EWS|BC|MBC|SEBC|GM|UR|general|cat(egory)?[\s.-]*[0-9IVX]|[1-3][AB]|backward|scheduled)\b/i;

/**
 * relaxations: the notice's printed age relaxations (Uttarakhand SC / ST / OBC +5 years). Used only when the limits
 * have no category of their own: one over the general limit is then told which printed relaxation would bring them
 * within it, never a flat "over the limit" (11 Dec critique, UKSSSC).
 */
export function AgeCheck({ asOn, limits, relaxations = [], heading = true }: { asOn: string; limits: Limit[]; relaxations?: Relaxation[]; heading?: boolean }) {
  const id = useId();
  const posts = useMemo(() => [...new Set(limits.map((l) => l.post))], [limits]);
  const [post, setPost] = useState(posts[0] ?? "");
  const cats = useMemo(() => [...new Set(limits.filter((l) => l.post === post).map((l) => l.category))], [limits, post]);
  const [cat, setCat] = useState(cats[0] ?? "");
  const [dob, setDob] = useState("");
  const category = cats.includes(cat) ? cat : cats[0] ?? "";
  const limit = limits.find((l) => l.post === post && l.category === category);

  // the answer: one line that says where the age stands, then (normal weight) what could still cover it
  // (11 Dec critique: it was 6-9 bold lines pointing at a folded list)
  let result: { ok: boolean; text: string; maybe?: boolean; items?: string[]; after?: string } | null = null;
  if (dob && limit && dob < asOn) {
    const age = calculateAgeAtDate(dob, asOn);
    const have = months(age.years, age.months);
    const ageText = `${age.years} years${age.months ? ` ${age.months} month${age.months === 1 ? "" : "s"}` : ""}`;
    const on = `On ${formatDate(asOn)} you will be ${ageText}`;
    const over = have >= months(limit.max + 1, 0);
    // with categories to choose from, the caste/category relaxations are already in each category's limit: only
    // the others (ex-servicemen, special consideration, disability…) are offered on top (11 Dec critique, KEA)
    const rel = relaxations.filter((r) => r.years > 0 && (cats.length <= 1 || !CATEGORY_WORDS.test(r.category)));
    const fits = rel.filter((r) => have < months(limit.max + r.years + 1, 0));
    // over the chosen category's limit but within another printed category's: name those
    const otherCats = over
      ? limits.filter((l) => l.post === post && l.category !== category && have < months(l.max + 1, 0)).map((l) => `${l.category}: up to ${l.max}`)
      : [];
    const items = [...otherCats.map((c) => `${c} (choose it above)`), ...fits.map((r) => `${r.category}: up to ${limit.max + r.years}`)];
    if (over && items.length) {
      result = { ok: false, maybe: true, text: `${on}: over the limit of ${limit.max}${cats.length > 1 ? ` for ${category}` : ""}.`,
        items, after: "Within the limit if one of these applies to you:" };
    } else if (over) {
      // by how much, not the day the limit was passed (12 Dec critique, round 11: "You turned 26 on 01 Jan 2016")
      result = { ok: false, text: `${on}: over the upper limit of ${limit.max} by ${say(have - months(limit.max + 1, 0))}.${rel.length ? " None of the printed relaxations reaches this age." : ""}` };
    } else if (limit.min && have < months(limit.min, 0)) {
      result = { ok: false, text: `${on}: under the minimum of ${limit.min} by ${say(months(limit.min, 0) - have)}.` };
    } else if (!limit.min && have < months(18, 0)) {
      // no minimum printed and under 18: not a pass (11 Dec critique, round 9: green "under the limit" for a 16-year-old)
      result = { ok: false, maybe: true, text: `${on}: under the upper limit of ${limit.max}. The notice prints no minimum age; the qualification it asks for usually decides it.` };
    } else {
      result = { ok: true, text: limit.min
        ? `${on}: within the limit of ${limit.min} to ${limit.max}.`
        : `${on}: under the upper limit of ${limit.max} (no minimum is printed).` };
    }
  }

  // the answer can sit below the screen on a phone once the date is picked: bring it into view
  const answer = useRef<HTMLDivElement>(null);
  // only the first answer: later changes of date or category leave the page where the thumb is
  const shown = useRef(false);
  const said = result?.text;
  useEffect(() => {
    if (!said || shown.current) return;
    shown.current = true;
    answer.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [said]);
  const limitText = limit ? `${limit.min ? `${limit.min} to ${limit.max}` : `up to ${limit.max}`} years` : "";

  const field = "mt-1 block w-full min-h-[44px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-navy";
  return (
    // the age check's prompts and answers are not the notice's facts: never in Google's snippet (12 Dec)
    <div data-nosnippet className="rounded-lg bg-subtle px-4 py-4 space-y-3">
      {heading && <p className="text-sm font-bold text-ink">Check your age for this notice</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-semibold text-muted" htmlFor={`${id}-dob`}>
          Your date of birth
          <input id={`${id}-dob`} type="date" value={dob} max={asOn} onChange={(e) => setDob(e.target.value)} className={field} />
        </label>
        {posts.length > 1 && (
          <label className="text-xs font-semibold text-muted" htmlFor={`${id}-post`}>
            Post
            <select id={`${id}-post`} value={post} onChange={(e) => setPost(e.target.value)} className={field}>
              {posts.map((p) => <option key={p} value={p}>{postLabel(p, limits)}</option>)}
            </select>
            {/* a long post name is cut inside the closed select (UK's Hindi names, 11 Dec critique): in full under it */}
            {post.length > 28 && <span className="mt-1 block text-sm font-normal leading-snug text-ink-2">{post}</span>}
          </label>
        )}
        {cats.length > 1 && (
          <label className="text-xs font-semibold text-muted" htmlFor={`${id}-cat`}>
            Your category
            <select id={`${id}-cat`} value={category} onChange={(e) => setCat(e.target.value)} className={field}>
              {cats.map((c) => <option key={c} value={c}>{c || "All candidates"}</option>)}
            </select>
          </label>
        )}
      </div>
      <div ref={answer} aria-live="polite" className="text-sm">
        <p className={`font-semibold ${result ? (result.ok ? "text-green" : result.maybe ? "text-navy" : "text-danger") : "text-muted font-normal"}`}>
          {result ? result.text : `Age limit${category && cats.length > 1 ? ` for ${category}` : ""}: ${limitText}, counted as on ${formatDate(asOn)}.`}
        </p>
        {result?.items && (
          <>
            <p className="mt-1 text-ink">{result.after}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink">{result.items.map((t) => <li key={t}>{t}</li>)}</ul>
          </>
        )}
      </div>
      <p className="text-[13px] leading-snug text-muted">
        {relaxations.length
          ? "Checked against the age limit and relaxations printed in the notification. The notification says who each relaxation is for."
          : "Only the age limits printed in the notification are checked. Other relaxations (ex-servicemen, persons with disabilities, government employees…) are in the official notification."}
      </p>
    </div>
  );
}
