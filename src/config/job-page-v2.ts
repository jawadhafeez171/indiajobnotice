// Which job pages use the section-block layout with an intro paragraph (owner's job-page plan, phase 2, 9 Dec 2026).
// Tried first on a representative group (9 Dec), then on every job page (10 Dec, owner's choice).
// Env JOB_PAGE_V2 overrides: "none" (back to the one-table layout), "test" (the group below only), or slugs
// separated by commas. Reverting is that env alone.

const TEST_GROUP = [
  "kea-fire-fighter-47992",                                            // uniformed, physical tables, KK/RPC round
  "uksssc-uniformed-constables-samuh-ga-in-various-36386",             // Hindi notice, physical tables
  "wbpsc-livestock-development-assistant-72248",                       // exam pattern and syllabus
  "itbp-detailed-advertisement-for-selection-to-the-post-of-49889",    // central, many posts, category table
  "apsrtc-diesel-mechanic-motor-mechanic-electrician-77715",           // vacancies by district
  "jkb-customer-service-associate-financial-services-v2-0-76551",      // bank
  "nmdc-machinist-fitter-welder-52680",                                // walk-in
  "kea-knndd-upnyaaskru-ingliiss-upnyaaskru-itihaas-upnyaaskru-71014", // teaching, many subjects
  "uksssc-shaayk-smiikssaa-adhikaarii-raajsv-up-niriikssk-73026",      // applications not open yet
  "odmho-medical-health-officer-staff-nurse-anm-81079",                // no fuller read
];

export function usesJobPageV2(slug: string): boolean {
  const env = (process.env.JOB_PAGE_V2 || "all").trim();
  if (env === "all") return true;
  if (env === "none") return false;
  const slugs = env === "test" ? TEST_GROUP : env.split(",").map((s) => s.trim());
  return slugs.includes(slug);
}
