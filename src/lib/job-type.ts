import type { JobNotification } from "@/data/jobs";

/**
 * Job type for doctors, nurses and IT jobs (31 Dec, owner's choice), the same rules as the agent's channel hashtags
 * #Doctors / #Nursing / #ITJobs (agent/channel.py SECTOR_TAGS + DOCTOR_QUALS; keep in step). The site's eight
 * categories stay as they are: a type cuts across them ("Medical & Nursing" holds both doctors and nurses; IT posts
 * are filed under Engineering or Administrative). Read from the title and post names, and for doctors also from the
 * degrees the notice asks for. For each post, doctors first: a medical college's Assistant Professor is a doctor's job.
 * A notice can have several types: one for each kind of post it has (jobTypesOf).
 */
export type JobType = "doctors" | "nursing" | "it";

// "specialist" only with a speciality or a hospital: a Finance or Procurement Specialist is not a doctor
const SPECIALITY =
  /(?:medicine|gynae?colog|obstetric|paediatric|pediatric|anaesthe|anesthe|radiolog|radiodiagnosis|patholog|orthopa?ed|psychiatr|ophthalm|dermatolog|cardiolog|neurolog|nephrolog|urolog|oncolog|\bent\b|microbiolog|physiolog|anatomy|pharmacolog|forensic|community medicine)/i;
const DOCTOR_POST = new RegExp(
  [
    "medical officer", "surgeon", "physician", "\\bdoctors?\\b", "\\bdentist", "casualty medical", "\\bcmo\\b", "senior resident",
    "junior resident", "ayush medical", "specialists?\\b.*\\b(?:hospital|esic|medical|health|nhm)\\b",
    "(?:hospital|esic|medical|health|nhm)\\b.*\\bspecialists?\\b", `${SPECIALITY.source}.*\\b(?:specialist|professor|faculty|resident)`,
    `\\b(?:specialist|professor|faculty|resident)s?\\b.*${SPECIALITY.source}`,
  ].join("|"),
  "i",
);
// "MS" alone is left out: it also means MS Office
const DOCTOR_QUALS = /\bmbbs\b|\bm\.b\.b\.s\b|\bbds\b|\bbams\b|\bbhms\b|\bbums\b|\bdnb\b|\bm\.d\.|\bmd\b(?!\s*office)/i;
const NURSING_POST = /\bnurs(?:e|es|ing)\b|\banm\b|\bgnm\b|midwi/i;
const IT_POST = new RegExp(
  [
    "programmer", "software", "developer", "information technology", "\\bit (?:officer|assistant|manager|professional|specialist)",
    "computer science", "system analyst", "systems? administrator", "network (?:engineer|administrator)", "database", "cyber",
    "data (?:scientist|analyst)", "web designer", "\\bict\\b", "artificial intelligence",
  ].join("|"),
  "i",
);

const seen = new WeakMap<JobNotification, JobType[]>();

function typeOf(name: string, quals = ""): JobType | null {
  if (DOCTOR_POST.test(name) || DOCTOR_QUALS.test(quals)) return "doctors";
  if (NURSING_POST.test(name)) return "nursing";
  if (IT_POST.test(name)) return "it";
  return null;
}

const ORDER: JobType[] = ["doctors", "nursing", "it"];

/** Every type the notice has a post for (31 Dec, owner's choice): each post judged by its own name and qualification,
 * so AIIMS Nagpur's MBBS scientist and ANM nurse put it under Doctors and Nursing, and a railway notice with one nurse
 * among 40 posts is under Nursing too (a nurse can apply). A notice without posts goes by its title and qualifications. */
export function jobTypesOf(job: JobNotification): JobType[] {
  const hit = seen.get(job);
  if (hit) return hit;
  const posts = job.posts || [];
  const found = new Set<JobType>();
  const fromTitle = typeOf(job.title, posts.length ? "" : (job.qualifications || []).join(" "));
  if (fromTitle) found.add(fromTitle);
  for (const p of posts) {
    const t = typeOf(p.postName, p.qualification || "");
    if (t) found.add(t);
  }
  const types = ORDER.filter((t) => found.has(t));
  seen.set(job, types);
  return types;
}

export function hasJobType(job: JobNotification, type: string): boolean {
  return (jobTypesOf(job) as string[]).includes(type);
}

export const JOB_TYPE_LABEL: Record<JobType, string> = { doctors: "Doctors", nursing: "Nursing", it: "IT / Computer" };
