import type { JobNotification } from "@/data/jobs";

/** How applications are made, as the agent read and checked it against the notice (agent apply_mode.py, 30 Dec).
 * Older notices without it keep their link; a bare homepage is called the official website, not "Apply online". */
export type ApplyMode = "online" | "post" | "hand" | "email";

const OFFLINE: Record<Exclude<ApplyMode, "online">, string> = { post: "by post", hand: "in person", email: "by email" };

export function hostOf(url?: string): string {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

function isHomepage(url?: string): boolean {
  try {
    return !!url && ["", "/"].includes(new URL(url).pathname);
  } catch {
    return false;
  }
}

const EMAIL = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/;

export type ApplyAction = {
  kind: "form" | "website" | "offline";
  label: string;        // the button: "Apply online", "Official website", "Apply by post"
  sub: string;          // under it: "on ibpsreg.ibps.in", "form and address in the notification"
  href: string;
};

/** What the page's main button does. */
export function applyAction(job: JobNotification): ApplyAction {
  const modes = job.applyModes ?? [];
  const offline = modes.filter((m): m is Exclude<ApplyMode, "online"> => m !== "online");
  if (modes.length && !modes.includes("online")) {
    const label = `Apply ${offline.map((m) => OFFLINE[m]).join(" or ")}`;
    const email = offline.length === 1 && offline[0] === "email" && job.applyTo && EMAIL.test(job.applyTo);
    return {
      kind: "offline", label, href: job.officialPdfUrl,
      sub: email ? `form and details in the notification` : "form and address in the notification",
    };
  }
  if (job.applyFormUrl) return { kind: "form", label: "Apply online", sub: `on ${hostOf(job.applyFormUrl)}`, href: job.applyFormUrl };
  if (isHomepage(job.applyOnlineUrl)) {
    return { kind: "website", label: "Official website", sub: hostOf(job.applyOnlineUrl), href: job.applyOnlineUrl };
  }
  return { kind: "form", label: "Apply online", sub: hostOf(job.applyOnlineUrl) ? `on ${hostOf(job.applyOnlineUrl)}` : "", href: job.applyOnlineUrl };
}

/** "Online", "By post", "Online or by email": the notice's ways to apply, for the facts table. */
export function applyModesText(job: JobNotification): string {
  const modes = job.applyModes ?? [];
  if (!modes.length) return "";
  const words = modes.map((m) => (m === "online" ? "online" : OFFLINE[m]));
  const text = words.join(" or ");
  return text[0].toUpperCase() + text.slice(1);
}

/** The notice takes applications only by post, by email or in person: nothing may send its reader to a website to apply. */
export function offlineOnly(job: JobNotification): boolean {
  const modes = job.applyModes ?? [];
  return modes.length > 0 && !modes.includes("online");
}

/** "How to apply" in a sentence, when the notice's own steps were not read (2 Jan: a court taking applications by hand
 * said "Apply on the official website"). */
export function howToApplyText(job: JobNotification): string {
  const offline = (job.applyModes ?? []).some((m) => m !== "online");
  return offline
    ? `Apply ${applyModesText(job).replace(/^./, (c) => c.toLowerCase())}. The steps are in the official notification.`
    : "Apply on the official website. The steps are in the official notification.";
}

export function isEmail(s?: string): boolean {
  return !!s && EMAIL.test(s);
}
