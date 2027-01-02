import { jobIndexable } from "@/lib/index-rules";
import { JobNotification, hasJobPosting, lastDayEnd, getJobAgeCutoffDate, formatAgeRange, formatFee, ageText, qualificationsOf, selectionOf } from "@/data/jobs";
import { getStateBySlug } from "@/config/states";
import { getJobTaxonomyLinks } from "@/lib/internal-links";
import { formatDate } from "@/lib/utils";
import { salaryRange, jobSeoDescription, jobPostingTitle, hiringOrganization } from "@/lib/seo";
import { termsLabel } from "@/components/jobs/JobListCard";
import { quickAnswers } from "@/lib/job-summary";
import { howToApplyText, offlineOnly } from "@/lib/apply-mode";

export interface FAQItem {
  question: string;
  answer: string;
}

/**
 * Generates official FAQs for a recruitment notification.
 * These directly address search intent for pages ranking around positions 8-20.
 */
export function getJobFaqs(job: JobNotification): FAQItem[] {
  const cutoffDate = getJobAgeCutoffDate(job);
  const state = job.stateSlug !== "central" ? getStateBySlug(job.stateSlug) : null;
  const stateLabel = state ? state.name : "Central Government";

  // the short title without its "(2,070 Posts)": each question stays one or two lines on a phone
  const name = job.shortTitle.replace(/\s*\([\d,]+ Posts?\)$/, "").replace(/…$/, "");
  return [
    {
      question: `How many vacancies are there in ${name}?`,
      answer: `${job.organization} has announced ${job.totalVacancies ? `${job.totalVacancies.toLocaleString("en-IN")} vacancies` : "vacancies"} for ${job.title}.${job.reservation ? " The table of vacancies by category on this page is copied from the notification." : " Category-wise vacancies are given in the official notification."}`,
    },
    {
      question: `What is the age limit for ${name}?`,
      answer: job.ageLimitText?.trim()
        ? `As stated in the notification: ${job.ageLimitText.trim()}`
        : job.ageKnown === false || !job.maxAge
        ? `The age limit is given in the official notification of ${job.organization}.`
        : `Age limit: ${formatAgeRange(job, "years")} as on ${formatDate(cutoffDate)}.${job.ageRelaxation ? ` ${job.ageRelaxation}` : " Relaxation for reserved categories is as per the notification."}`,
    },
    {
      question: `What educational qualification is required for ${name}?`,
      answer: qualificationsOf(job).length
        ? `As stated in the notification: ${qualificationsOf(job).join("; ")}.`
        : "The educational qualification is given in the official notification.",
    },
    {
      question: `What is the selection process and exam pattern?`,
      answer: selectionOf(job).length
        ? `As stated in the notification: ${selectionOf(job).join(" → ")}.`
        : "The selection process is given in the official notification.",
    },
    {
      question: `What is the application fee for ${name}?`,
      answer: formatFee(job) === "See notification"
        ? "The application fee, if any, is given in the official notification."
        : `Application fee: ${formatFee(job)}`,
    },
    {
      question: `What is the last date to apply for ${name}?`,
      answer: !job.applicationEndDate
        ? "The last date is given in the official notification."
        : job.isWalkIn
        ? `This is a walk-in interview on ${formatDate(job.applicationEndDate)}; see the notification for the time and venue.`
        : `The last date to apply is ${formatDate(job.applicationEndDate)}.`,
    },
  ];
}

/**
 * Builds clean, single-instance JSON-LD structured data graph for Google Search Console.
 * Validates against Google JobPosting guidelines:
 * - Active listings: Google JobPosting + BreadcrumbList + FAQPage
 * - Closed listings: WebPage (Expired Job compliant) + BreadcrumbList + FAQPage
 */
/** JobPosting description: Google wants the job described, not just named. Facts from the notice only. */
function jobPostingDescription(job: JobNotification): string {
  const lines = [`<p>${job.title}, notified by ${job.organization}.</p>`];
  const facts: string[] = [];
  if (job.totalVacancies) facts.push(`Vacancies: ${job.totalVacancies.toLocaleString("en-IN")}`);
  if (job.posts?.length) facts.push(`Posts: ${job.posts.slice(0, 12).map((p) => `${p.postName}${p.vacancies ? ` (${p.vacancies})` : ""}`).join("; ")}`);
  if (qualificationsOf(job).length) facts.push(`Qualification: ${qualificationsOf(job).join("; ")}`);
  if (job.ageLimitText?.trim() || (job.ageKnown !== false && job.maxAge)) facts.push(`Age limit: ${ageText(job)}`);
  if (job.salary) facts.push(`Pay: ${job.salary}`);
  if (formatFee(job) !== "See notification") facts.push(`Application fee: ${formatFee(job)}`);
  if (selectionOf(job).length) facts.push(`Selection: ${selectionOf(job).join(", ")}`);
  if (job.applicationEndDate) facts.push(`${job.isWalkIn ? "Walk-in date" : "Last date"}: ${formatDate(job.applicationEndDate)}`);
  if (facts.length) lines.push(`<ul>${facts.map((f) => `<li>${f}</li>`).join("")}</ul>`);
  lines.push(offlineOnly(job) ? `<p>${howToApplyText(job)}</p>`
    : "<p>Apply on the official website; see the official notification for full details.</p>");
  return lines.join("");
}

/**
 * The kind of employment, from the notice's own wording (11 Nov: every job said FULL_TIME, though about a third
 * of open ones are contract posts). Apprenticeships are INTERN, part-time posts PART_TIME, contract / fixed-term
 * / tenure posts TEMPORARY, deputation none (not an open hire), regular recruitment FULL_TIME.
 */
function employmentType(job: JobNotification): string | undefined {
  const t = `${job.title} ${job.shortTitle || ""}`;
  if (/apprentic|internship/i.test(t)) return "INTERN";
  if (/part[- ]?time/i.test(t)) return "PART_TIME";
  const terms = termsLabel(job);
  if (terms === "Deputation") return undefined;
  if (terms === "Contract") return "TEMPORARY";
  return "FULL_TIME";
}

/** When the page's facts last changed (the agent records it), else the day the notice was read. */
function modifiedIso(job: JobNotification): string {
  const at = Date.parse((job.modifiedAt || "").replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
  return Number.isNaN(at) ? new Date(job.lastVerifiedDate || "2026-10-23").toISOString() : new Date(at).toISOString();
}

export function generateJobStructuredData(job: JobNotification, canonicalUrl: string) {
  // closed, or open-ended and long issued: no JobPosting (a stale posting is penalised by Google for Jobs)
  // a page kept out of search carries no JobPosting either (16 Dec)
  const isClosed = !hasJobPosting(job) || !jobIndexable(job);
  const taxonomy = getJobTaxonomyLinks(job);
  const state = job.stateSlug !== "central" ? getStateBySlug(job.stateSlug) : null;
  // central jobs: the country only ("National / All-India" is not a region)
  const locationRegion = state ? state.name : undefined;
  const pay = salaryRange(job);

  // 1. BreadcrumbList Schema
  const breadcrumbListSchema = {
    "@type": "BreadcrumbList",
    itemListElement: taxonomy.breadcrumbTrail.map((crumb, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: crumb.label,
      item: crumb.href.startsWith("http") ? crumb.href : `https://www.indiajobnotice.com${crumb.href}`,
    })),
  };

  // FAQPage: the page's Quick answers (since 21 Dec), word for word as shown, so answer engines (Bing/ChatGPT,
  // Perplexity) read them as questions and answers. None when the page shows none.
  const qa = quickAnswers(job);
  const faqSchema = qa.length ? {
    "@type": "FAQPage",
    mainEntity: qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  } : null;

  // 2. Primary Entity: JobPosting or WebPage
  const primaryEntity = !isClosed
    ? {
        "@type": "JobPosting",
        // the job alone, as Google asks (4 Dec: it was the whole notice title)
        title: jobPostingTitle(job),
        description: jobPostingDescription(job),
        // a fixed date: the notice's own start date, else the day the site added it
        datePosted: new Date(job.notificationDate || job.applicationStartDate || job.lastVerifiedDate || "2026-10-30").toISOString(),
        dateModified: modifiedIso(job),
        // the end of the last day in India; open-ended notices end NO_LAST_DATE_DAYS after issue (hasJobPosting)
        validThrough: job.applicationEndDate ? lastDayEnd(job.applicationEndDate) : undefined,
        ...(employmentType(job) ? { employmentType: employmentType(job) } : {}),
        // no sameAs: the apply or notice link is not the body's own website
        // the employer: the department an exam body recruits for, else the organisation
        hiringOrganization: {
          "@type": "Organization",
          name: hiringOrganization(job),
        },
        jobLocation: {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            addressCountry: "IN",
            ...(locationRegion ? { addressRegion: locationRegion } : {}),
          },
        },
        // pay only when the notification states it (an empty amount is an error in Search Console)
        ...(pay ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: "INR",
            value: { "@type": "QuantitativeValue", unitText: pay.unit, minValue: pay.min, ...(pay.max ? { maxValue: pay.max } : {}) },
          },
        } : {}),
        ...(job.advtNo ? { identifier: { "@type": "PropertyValue", name: job.organization, value: job.advtNo } } : {}),
        qualifications: qualificationsOf(job).join(", "),
        // applications are made on the official website, not here
        directApply: false,
        url: canonicalUrl,
      }
    : {
        "@type": "WebPage",
        name: job.title,
        description: jobSeoDescription(job),
        url: canonicalUrl,
        dateModified: modifiedIso(job),
      };

  return {
    "@context": "https://schema.org",
    "@graph": [
      primaryEntity,
      breadcrumbListSchema,
      ...(faqSchema ? [faqSchema] : []),
    ],
  };
}
