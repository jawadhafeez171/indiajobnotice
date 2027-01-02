// Made on the server (9 Dec: hydrating the whole page kept phones busy for 3-5 s); the parts that need the
// browser are small client islands (JobPageIslands): save, the phone apply bar, day counts, the status badge.
import { safeJson } from "@/lib/json-ld";
import React from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  Clock,
  FileText,
  ExternalLink,
  ArrowLeft,
  Ban,
  ShieldCheck,
} from "lucide-react";
import { JobNotification } from "@/data/jobs";
import { formatDate, cn } from "@/lib/utils";
import { DaysLeft, JumpNavWatch, LiveStatusBadge, OpensIn, PhaseCheck, PhoneApplyBar, SaveJobButton } from "./JobPageIslands";
import { WhatsAppLogo } from "@/components/common/SocialIcons";
import { getStateBySlug } from "@/config/states";
import { ReservedAdSlot } from "@/components/ads/ReservedAdSlot";
import { generateGoogleCalendarUrl } from "@/lib/calendar";
import { documentOnly, glanceFacts, opensLater } from "./JobFactSections";
import { JobFactBlocks, JobFactsTable, jumpSections } from "./JobFactsTable";
import { jobIntroParts } from "@/lib/job-summary";
import { ClosedRecruitmentAlert } from "./ClosedRecruitmentAlert";
import { NoticeTitle } from "./NoticeTitle";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { JobTaxonomyBar } from "./JobTaxonomyBar";
import { RelatedOpportunitiesSection } from "./RelatedOpportunitiesSection";
import { getJobTaxonomyLinks, noticeArea, RelatedOpportunity } from "@/lib/internal-links";
import { generateJobStructuredData } from "@/lib/structured-data";
import { jobHeading } from "@/lib/seo";
import { applyAction, howToApplyText, offlineOnly } from "@/lib/apply-mode";
import { isJobApplicationClosed, getJobVerificationMeta, getJobCanonicalPath, stageSummary } from "@/data/jobs";

interface Props {
  job: JobNotification;
  stateSlug?: string;
  activeJobs: JobNotification[];
  related: RelatedOpportunity[];
  /** The other notice of the same round (Karnataka: KK and RPC), from getSiblingNotices. */
  siblings?: JobNotification[];
  /** the section-block layout with an intro paragraph (config/job-page-v2) */
  blocks?: boolean;
}

/** "kea.kar.nic.in": where the Apply button leads, said before the visitor leaves. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function JobDetailView({ job, stateSlug, activeJobs, related, siblings = [], blocks = false }: Props) {
  const area = noticeArea(job);
  const sibling = siblings[0];
  const siblingArea = sibling ? noticeArea(sibling) : null;
  const isClosed = isJobApplicationClosed(job);
  const opens = opensLater(job);
  const stateInfo = job.stateSlug !== "central" ? getStateBySlug(job.stateSlug) : null;
  const taxonomy = getJobTaxonomyLinks(job);
  const verificationMeta = getJobVerificationMeta(job);
  const applyHost = hostOf(job.applyOnlineUrl);
  const action = applyAction(job);
  const facts = glanceFacts(job);
  const intro = blocks ? jobIntroParts(job) : null;
  // a walk-in has no online form unless its notice gives one: the notice leads (11 Dec critique, NAMO)
  const walkIn = Boolean(job.isWalkIn) && !isClosed;
  const site = job.applyOnlineUrl && job.applyOnlineUrl !== job.officialPdfUrl ? job.applyOnlineUrl : "";

  const deadlineCalendarUrl = generateGoogleCalendarUrl({
    title: `Last date: ${job.shortTitle}`,
    description: `${job.organization}${job.totalVacancies ? ` (${job.totalVacancies} posts)` : ""}.\n${offlineOnly(job) ? howToApplyText(job) : `Apply on the official website: ${job.applyOnlineUrl}`}`,
    startDate: job.applicationEndDate,
    location: job.isCentral ? "All India" : stateInfo?.name || "",
    url: job.applyOnlineUrl,
  });

  const basePrefix = job.isCentral || !stateSlug || stateSlug === "central"
    ? `/jobs/${job.slug}`
    : `/state/${stateSlug}/jobs/${job.slug}`;
  const canonicalUrl = `https://www.indiajobnotice.com${basePrefix}`;
  const structuredData = generateJobStructuredData(job, canonicalUrl);
  // the same sections, in the same words, as the headings they jump to (11 Dec critique, round 8)
  const sections = jumpSections(job);
  const back = stateInfo
    ? { href: `/state/${stateInfo.slug}`, label: `${stateInfo.name} jobs` }
    : { href: "/", label: "All jobs" };
  const tertiary = "inline-flex items-center gap-1.5 min-h-[44px] px-1 text-sm font-semibold text-ink-2 hover:text-navy transition-colors";

  return (
    <div
      data-job-page
      className={cn(
        "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-10 sm:pt-6 print:p-0 print:m-0 print:max-w-none",
        // the room for the phone bar is under the footer now (globals.css), not between the page and the footer
      )}
    >
      {/* Schema.org Structured Data Graph (JobPosting / WebPage + BreadcrumbList) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJson(structuredData) }}
      />

      {/* Breadcrumb (its Google data is in the page's structured data above) */}
      <Breadcrumbs
        items={taxonomy.breadcrumbTrail.slice(1).map((c, i, all) => (i === all.length - 1 ? { label: c.label } : c))}
        data={false}
        aside={
          <Link href={back.href} className="inline-flex text-navy hover:underline font-bold items-center gap-1 py-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{back.label}</span>
          </Link>
        }
      />

      {/* Wide screens: the title and the facts on the left, the glance panel beside the title from the top */}
      <div className="mt-4 sm:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-x-12">
      {/* What it is and who publishes it */}
      <header className="lg:col-start-1 lg:row-start-1 min-w-0">
        {/* wraps as a row: a long stage chip moves under the code whole, never broken over two lines (12 Dec critique) */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-2 py-1 rounded bg-navy-tint text-navy font-bold text-xs flex items-center gap-1.5 shrink-0">
            <Building2 className="w-3.5 h-3.5 text-navy" aria-hidden />
            {job.orgShortCode}
          </span>
          <span
            className={cn(
              // phones: the code (KEA · KA) and the breadcrumb already name the state
              "hidden sm:inline-block text-xs font-bold px-2 py-1 rounded truncate min-w-0",
              job.isCentral ? "bg-navy-tint text-navy" : "bg-saffron-tint text-saffron"
            )}
          >
            {job.isCentral ? "Central" : stateInfo?.name}
          </span>
          {/* a recruitment under way: where it stands ("Eligibility list out · 16 Oct"), not just "closed" */}
          {job.inProgress && isClosed && stageSummary(job) ? (
            <span className="max-w-full truncate whitespace-nowrap rounded bg-navy-tint px-2 py-1 text-xs font-bold leading-snug text-navy">
              {stageSummary(job)}
            </span>
          ) : (
            <LiveStatusBadge
              className="shrink-0"
              status={isClosed && job.status !== "RESULT_OUT" && job.status !== "ADMIT_CARD_OUT" ? "APPLICATIONS_CLOSED" : job.status}
              end={job.applicationEndDate}
              start={job.isWalkIn ? undefined : job.applicationStartDate}
              walkIn={job.isWalkIn}
            />
          )}
          <SaveJobButton jobId={job.id} />
        </div>

        {/* the name people search as the heading; the notice's own title is no longer shown under it
            (11 Dec, owner's choice) */}
        <NoticeTitle text={jobHeading(job)} />
        {!job.title.startsWith(job.organization) && (
          <p className="mt-2 text-sm text-ink-2 font-semibold">{job.organization}</p>
        )}
        {/* what the notice's facts add up to (phase 2; built from the facts alone, lib/job-summary) */}
        {/* phones: the first sentence only; the rest repeats At a glance just below (11 Dec critique) */}
        {intro && (
          <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink">
            {intro.lead}{intro.rest && <span className="max-sm:hidden"> {intro.rest}</span>}
          </p>
        )}

        {/* Which of a round's two notices this is (Karnataka: KK and RPC), and where the other one is */}
        {area && sibling && siblingArea && (
          <p className="mt-2 text-sm text-ink-2 max-w-prose">
            This notice: posts in the {area.label}.{" "}
            <Link href={getJobCanonicalPath(sibling)} className="inline-flex min-h-[44px] items-center font-semibold text-navy underline underline-offset-2 hover:text-saffron">
              Posts in the {siblingArea.label}: separate notice
            </Link>
            {sibling.applicationEndDate && <span className="text-muted"> (last date {formatDate(sibling.applicationEndDate)})</span>}
          </p>
        )}
      </header>

        {/* At a glance and the actions: first on phones, a column that stays in view on wide screens */}
        <aside data-glance className="mt-6 lg:mt-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-start lg:sticky lg:top-[115px] print:static">
          {/* phones: a tighter box, a small label for the heading and the facts in a ruled two-column grid
              (11 Dec, owner: "sleeker"); wide screens keep the roomier panel */}
          <div className="rounded-xl border border-line bg-surface p-4 lg:p-5 shadow-2xs print:border-none print:shadow-none print:p-0">
            {facts.length > 0 && <h2 className="text-xs lg:text-sm font-bold uppercase lg:normal-case tracking-[0.08em] lg:tracking-normal text-muted lg:text-ink">At a glance</h2>}
            {facts.length > 0 && <dl className="mt-2 lg:mt-3 mb-4 lg:mb-5 grid grid-cols-2 gap-x-4 lg:gap-y-3 max-lg:[&>div]:border-t max-lg:[&>div]:border-line max-lg:[&>div]:py-1.5">
              {facts.map((f) => (
                <div key={f.label} className={cn("min-w-0", f.wide && "col-span-2")}>
                  <dt className="text-xs text-muted">{f.label}</dt>
                  <dd className={cn("text-sm font-semibold text-ink leading-snug", f.strong && "text-[15px] font-bold")}>
                    {f.href ? <a href={f.href} className="-my-3 -mx-1 inline-block min-w-11 px-1 py-[13px] underline decoration-line decoration-dotted underline-offset-4 hover:text-navy hover:decoration-navy">{f.value}</a> : f.value}
                    {/* the day count is worked out again in the browser: this HTML may be from an earlier day */}
                    {f.note && (f.note === "Closed" || !job.applicationEndDate
                      ? <span className="block text-xs font-semibold text-muted">{f.note}</span>
                      : <DaysLeft block date={job.applicationEndDate} className="text-xs" />)}
                  </dd>
                </div>
              ))}
            </dl>}
            <div id="job-actions" className="space-y-2 lg:space-y-2.5 print:hidden">
              {isClosed ? (
                // a status line, not a button-like box (11 Dec critique: it looked like a disabled button and came first)
                <p className="flex items-center justify-center gap-2 px-1 py-1 text-ink-2 font-semibold text-sm text-center">
                  <Ban className="w-4 h-4 shrink-0" aria-hidden />
                  Applications closed{job.applicationEndDate ? ` on ${formatDate(job.applicationEndDate)}` : ""}
                </p>
              ) : opens ? (
                <p className="flex flex-col items-center justify-center px-4 py-2.5 rounded-lg bg-navy-tint text-center">
                  <span className="inline-flex items-center gap-2 font-bold text-sm text-navy">
                    <Clock className="w-4 h-4" aria-hidden />
                    Opens {formatDate(opens)}<OpensIn date={opens} />
                  </span>
                  {applyHost && <span className="text-[12px] font-medium text-ink-2">on {applyHost}</span>}
                </p>
              ) : walkIn ? (
                <a
                  href={job.officialPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col items-center justify-center px-6 py-2.5 rounded-lg bg-saffron-solid hover:bg-saffron-strong text-white shadow-xs transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-sm">
                    <FileText className="w-4 h-4" aria-hidden />
                    Walk-in notice
                  </span>
                  <span className="text-[12px] font-medium text-white">date, venue and documents to bring</span>
                </a>
              ) : (
                // how the notice says to apply (30 Dec): its form, the official website, or by post / email / in person
                <a
                  href={action.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col items-center justify-center px-6 py-2.5 rounded-lg bg-saffron-solid hover:bg-saffron-strong text-white shadow-xs transition-colors"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-sm">
                    {action.kind === "offline" ? <FileText className="w-4 h-4" aria-hidden /> : <ExternalLink className="w-4 h-4" aria-hidden />}
                    {action.label}
                  </span>
                  {action.sub && <span className="text-[12px] font-medium text-white">{action.sub}</span>}
                </a>
              )}
              {walkIn || (action.kind === "offline" && !isClosed && !opens) ? (site && (
                <a
                  href={site}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-lg border-2 border-navy bg-surface hover:bg-navy-tint text-navy font-bold text-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden />
                  Official website{hostOf(site) ? `: ${hostOf(site)}` : ""}
                </a>
              )) : (
                <a
                  href={job.officialPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn("flex items-center justify-center gap-2 px-5 py-3 rounded-lg border-2 border-navy font-bold text-sm transition-colors",
                    isClosed ? "bg-navy-solid text-white hover:bg-navy" : "bg-surface hover:bg-navy-tint text-navy")}
                >
                  <FileText className="w-4 h-4" aria-hidden />
                  {documentOnly(job) ? "Latest official document" : "Official notification"}
                </a>
              )}
              <div className="flex flex-wrap items-center justify-center gap-x-5">
                {!isClosed && job.applicationEndDate && (
                  <a href={deadlineCalendarUrl} target="_blank" rel="noreferrer" className={tertiary}>
                    <Calendar className="w-4 h-4 text-navy" aria-hidden />
                    Add to calendar
                  </a>
                )}
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${job.title}: ${canonicalUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className={tertiary}
                >
                  <WhatsAppLogo className="w-4 h-4 text-[#13853F]" />
                  Share
                </a>
              </div>
            </div>
            {/* phones: a link down to the age check, which sits under the age facts in Who can apply (11 Dec critique) */}
            {!isClosed && job.ageAsOn && (job.ageLimits || []).length > 0 && (
              <a href="#age-check" className="mt-1 flex min-h-[44px] items-center gap-1.5 border-t border-line pt-1 text-sm font-bold text-navy hover:text-saffron lg:hidden print:hidden">
                <Calendar className="h-4 w-4" aria-hidden />
                Check your age for this job
              </a>
            )}

          </div>
          <p className="mt-3 px-1 text-xs text-muted flex items-center gap-1.5 flex-wrap">
            <ShieldCheck className="w-3.5 h-3.5 text-green" aria-hidden />
            <span>{documentOnly(job) ? "From the official documents" : "From the official notification"}</span>
            {verificationMeta.lastVerifiedDate && <span>· Added {formatDate(verificationMeta.lastVerifiedDate)}</span>}
          </p>
        </aside>

        {/* The facts, in the order a candidate checks them */}
        <div className="lg:col-start-1 lg:row-start-2 min-w-0 mt-8 space-y-9">
          {/* a page made before applications closed or opened and not yet rebuilt says so */}
          <PhaseCheck closed={isClosed} opens={opens} end={job.applicationEndDate} start={job.applicationStartDate} walkIn={job.isWalkIn} />
          {isClosed && !job.inProgress && (
            <ClosedRecruitmentAlert job={job} stateSlug={stateSlug} activeJobs={activeJobs} />
          )}

          {/* phones: stays under the site header while the sections scroll (11 Dec critique: once past it there was
              no way between sections) */}
          {sections.length > 2 && <nav aria-label="On this page" data-nosnippet data-jump-nav className="jump-nav print:hidden -mb-2 max-md:sticky max-md:top-16 max-md:z-20 max-md:-mx-4 max-md:border-b max-md:border-line max-md:bg-canvas/95 max-md:px-4 max-md:backdrop-blur-sm">
            {/* phones: short labels on one row (11 Dec critique) */}
            {/* one row always (a second row at 360 px hid the headings it jumped to): scrolls sideways if ever too long */}
            <ul className="flex max-sm:flex-nowrap max-sm:overflow-x-auto sm:flex-wrap gap-x-5 gap-y-1 text-sm [scrollbar-width:none]">
              {sections.map((x) => (
                <li key={x.id} className="shrink-0">
                  <a href={`#${x.id}`} className="-mx-2.5 inline-flex items-center min-h-[44px] px-2.5 font-semibold text-navy underline-offset-4 hover:underline aria-[current]:underline aria-[current]:decoration-saffron aria-[current]:decoration-2 aria-[current]:underline-offset-[6px]">
                    {x.short ? <><span className="sm:hidden">{x.short}</span><span className="max-sm:hidden">{x.label}</span></> : x.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>}
          {sections.length > 2 && <JumpNavWatch />}

          {/* the whole notice as one two-column table (owner's choice, 20 Nov), or section blocks (9 Dec, phase 2) */}
          {blocks ? <JobFactBlocks job={job} /> : <JobFactsTable job={job} />}
        </div>
      </div>

      <div className="mt-12 space-y-8">
        <ReservedAdSlot slotType="leaderboard" slotId={`job-detail-${job.slug}`} className="print:hidden" />

        {/* Similar jobs, then more jobs by state, qualification and organisation */}
        <RelatedOpportunitiesSection currentJob={job} related={related.filter((r) => !siblings.some((x) => x.id === r.job.id))} />
        <JobTaxonomyBar job={job} />

        <p className="text-xs text-muted flex items-start gap-2 max-w-prose">
          <ShieldCheck className="w-4 h-4 text-green shrink-0" aria-hidden />
          <span>
            IndiaJobNotice is not a government website. {isClosed
              ? "These details are taken from the official documents; the documents themselves are the final word."
              : "These details are taken from the official notification; check the notification itself before you apply."}
          </span>
        </p>
      </div>

      {/* Phones: the last date and Apply (or when applications open), once the panel's buttons have scrolled away */}
      {!isClosed && (
        <PhoneApplyBar
          targetId="job-actions"
          opens={opens}
          opensLabel={opens ? formatDate(opens) : ""}
          end={job.applicationEndDate || undefined}
          endLabel={job.applicationEndDate ? formatDate(job.applicationEndDate) : undefined}
          walkIn={job.isWalkIn}
          shortTitle={job.shortTitle}
          applyUrl={action.href}
          applyLabel={action.label}
          offline={action.kind === "offline"}
          pdfUrl={job.officialPdfUrl}
        />
      )}
    </div>
  );
}
