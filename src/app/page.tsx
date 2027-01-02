import React from "react";
import { Instrument_Serif } from "next/font/google";
import { CalendarDays, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { TelegramLogo, WhatsAppLogo, InstagramLogo, INSTAGRAM_URL } from "@/components/common/SocialIcons";
import { MajorRecruitmentsSection } from "@/components/jobs/MajorRecruitmentsSection";
import { getListingJobs, todayIST, updatesDay } from "@/data/jobs";
import { getAllJobs } from "@/lib/jobs-store";
import { HomeSearch } from "@/components/home/HomeSearch";
import { TodaySummary } from "@/components/home/TodaySummary";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { QualificationBar } from "@/components/home/QualificationBar";
import { matchesQualification } from "@/components/jobs/JobListCard";
import { AgeCheckLink } from "@/components/home/AgeCheckLink";
import { homeListJobs, forFirstView } from "@/lib/list-jobs";
import { tabCounts, matchesStatus, FIRST_TABS } from "@/lib/list-status";
import { OpenJobLinks } from "@/components/jobs/OpenJobLinks";

// the Telegram link's italic (10 Dec, owner's choice: Instrument Serif); only this page loads it, served from our own domain
const telegramFont = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap" });

// the year in the title follows the calendar (set when the page is built)
const YEAR = new Date().getFullYear();

// Google showed "indiajobnotice.com" as the site name (25 Nov): the name now opens the home page title, one of the
// places Google's site-name system reads (with the WebSite data in the layout and og:site_name)
export const metadata = {
  title: { absolute: `India Job Notice: Latest Government Jobs ${YEAR}, Sarkari Naukri Notifications` },
  description: "Government job notifications from official sources across India: last dates, eligibility, admit cards and results for central and state recruitments.",
  alternates: {
    canonical: "https://www.indiajobnotice.com",
  },
  openGraph: {
    title: "India Job Notice: Verified Government Job Alerts",
    description: "Central and state government jobs with last dates, eligibility and the official notification link, read from each recruiting body's own notice.",
    url: "https://www.indiajobnotice.com",
    siteName: "India Job Notice",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "India Job Notice: Verified Government Job Alerts",
    description: "Central and state government jobs with last dates, eligibility and the official notification link, read from each recruiting body's own notice.",
  },
};

export default async function HomePage() {
  const allJobs = await getAllJobs();
  const listedJobs = getListingJobs(allJobs);

  // one list: listed jobs plus recruitments under way, each once
  const listJobs = homeListJobs(allJobs);
  // the page carries only the first tabs' jobs and every tab's count; the rest load from /home-list when needed
  // (1 Dec: the whole list made the page 4.3 MB and Lighthouse scored it in the 60s)
  const counts = tabCounts(listJobs);
  const firstJobs = listJobs.filter((j) => FIRST_TABS.some((t) => matchesStatus(j, t))).map(forFirstView);
  // the qualification bar's numbers: open jobs per qualification, by the list's own rule (Open tab, no other filter)
  const openJobs = listJobs.filter((j) => matchesStatus(j, "APPLY_OPEN"));
  const qualCounts = Object.fromEntries(
    ["10th", "12th", "tech", "graduate", "teaching", "doctors", "nursing", "it"].map((q) => [q, openJobs.filter((j) => matchesQualification(j, q)).length]),
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <a
        href="#results-count"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-3 focus:rounded-lg focus:bg-navy-solid focus:text-white focus:font-bold"
      >
        Skip to the job list
      </a>
      <Navbar currentStateSlug="central" />

      <main id="main-content" className="flex-1 w-full flex flex-col">
      {/* Hero: heading, Telegram button and search on the navy band, centred at every width */}
      {/* phones: a shorter band (11 Nov), the heading on one line and the Telegram button shown, so the list starts sooner */}
      <section className="on-dark relative overflow-hidden px-4 sm:px-6 pt-4 pb-2 sm:pt-7 sm:pb-4 md:pt-10 md:pb-6 bg-[linear-gradient(115deg,#061438_0%,#0B2862_58%,#103B83_100%)]">
        <HeroBackdrop />
        {/* text and search above the decoration */}
        <div className="relative max-w-6xl mx-auto">
          {/* "Latest" only from sm up: on a phone "Government jobs, verified" fits one line; the page text keeps it */}
          <h1 className="font-display text-[25px] sm:text-[34px] lg:text-[48px] font-bold text-white tracking-tight leading-[1.12] text-balance text-center first-letter:uppercase">
            <span className="hidden sm:inline">Latest </span>government jobs, <span className="text-[#FF841C]">verified</span>
          </h1>
          {/* Telegram button in place of the proof line (10 Dec, owner's choice: logo and text on the band, no pill) */}
          <div className="mt-2 sm:mt-3 md:mt-4 flex justify-center">
            <a
              href="https://t.me/india_jobnotice"
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center gap-2.5 min-h-[44px] px-1 text-white font-semibold text-[14px]"
            >
              <span className="grid place-items-center w-7 h-7 rounded-full bg-white text-[#229ED9] shrink-0 transition-[filter,box-shadow] group-hover:brightness-110 group-hover:shadow-[0_0_0_4px_rgba(42,171,238,0.25)]">
                <TelegramLogo className="w-5 h-5" />
              </span>
              <span className={`${telegramFont.className} italic text-[19px] sm:text-[20px] font-normal leading-none tracking-[0.01em] underline decoration-transparent decoration-1 underline-offset-[6px] transition-colors group-hover:decoration-white/60`}>Join on Telegram</span>
              <span className="pl-2.5 border-l border-white/30 text-[12.5px] font-medium text-[#B9C8E3]">Free alerts</span>
            </a>
          </div>

          {/* search sits in the hero: the first job is one screen closer */}
          <div className="mt-3 md:mt-6 max-w-2xl mx-auto">
            <HomeSearch
              onDark
              extra={
                // only where the "Am I eligible?" box is not already beside the list (it is from xl up)
                <AgeCheckLink className="xl:hidden inline-flex items-center gap-1 min-h-[44px] text-[13px] font-medium text-[#C0D0E8] hover:text-white" />
              }
            />
          </div>
        </div>
      </section>

      {/* open jobs by qualification: one strip under the band (10 Dec, owner's choice) */}
      <QualificationBar counts={qualCounts} />

      {/* What changed today: one line, opening the Today tab of the list */}
      <TodaySummary jobs={firstJobs} serverToday={updatesDay()} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-8 flex-1 w-full xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-6 xl:items-start">
        {/* Jobs: the stage tabs, the count and the list */}
        <div className="min-w-0">
          <MajorRecruitmentsSection jobs={firstJobs} counts={counts} fullListUrl="/home-list" currentStateSlug="central" hideSearch showLayoutSwitch={false} narrow />
          <div className="mt-6">
            <OpenJobLinks jobs={listedJobs} />
          </div>
        </div>

        {/* Side column on wide screens; under the list on phones */}
        {/* wide screens: stays in view while the list scrolls (11 Nov) */}
        <aside className="mt-10 xl:mt-[4.5rem] xl:sticky xl:top-[115px] xl:self-start space-y-4" aria-label="Age check and alerts">
          {/* Age check: date of birth -> the open jobs whose age limit includes it */}
          <section
            id="age-check"
            aria-labelledby="age-check-title"
            tabIndex={-1}
            className="scroll-mt-24 md:scroll-mt-32 rounded-2xl border border-line bg-surface p-5 shadow-sm focus:outline-none transition-shadow duration-500 data-[flash]:ring-4 data-[flash]:ring-saffron-light/70 motion-reduce:transition-none"
          >
            <h2 id="age-check-title" className="flex items-center gap-2.5 font-display text-[22px] font-bold tracking-tight text-ink">
              <CalendarDays className="w-6 h-6 text-navy" aria-hidden />
              Am I eligible?
            </h2>
            <p className="mt-1.5 text-sm text-ink-2">
              Enter your date of birth to see the open jobs whose age limit includes you.
            </p>
            <form action="/calculator" method="get" className="mt-4 space-y-3">
              <input
                type="date"
                name="dob"
                required
                max={todayIST()}
                aria-label="Your date of birth"
                className="w-full h-12 px-3 rounded-lg border border-control bg-surface text-[15px] text-ink focus:border-navy"
              />
              <button
                type="submit"
                className="w-full h-12 rounded-lg bg-navy-solid hover:bg-navy-strong text-white font-bold text-[15px]"
              >
                Check jobs for my age
              </button>
            </form>
          </section>

          {/* Alerts: both channels, each in its own brand colour (phones have them in the footer) */}
          {/* slim bars, one line each (11 Nov, owner's choice) */}
          <section aria-label="Job alerts" data-channel-links className="hidden sm:block space-y-2">
            <a
              href="https://t.me/india_jobnotice"
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-2.5 px-3.5 min-h-[44px] py-2 rounded-lg bg-[#1A7DB0] hover:bg-[#156C99] text-white transition-colors"
            >
              <TelegramLogo className="w-5 h-5 shrink-0" />
              <span className="flex-1 min-w-0 font-semibold text-[14px] leading-tight">Join on Telegram</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
            <a
              href="https://whatsapp.com/channel/0029Vb9GFwsGzzKXYJyKer1C"
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-2.5 px-3.5 min-h-[44px] py-2 rounded-lg bg-[#13853F] hover:bg-[#0E7A3E] text-white transition-colors"
            >
              <WhatsAppLogo className="w-5 h-5 shrink-0" />
              <span className="flex-1 min-w-0 font-semibold text-[14px] leading-tight">Join on WhatsApp</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-2.5 px-3.5 min-h-[44px] py-2 rounded-lg bg-instagram transition-[filter]"
            >
              <InstagramLogo className="w-5 h-5 shrink-0" />
              <span className="flex-1 min-w-0 font-semibold text-[14px] leading-tight">Follow on Instagram</span>
              <ChevronRight className="w-4 h-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
          </section>
        </aside>
      </div>
      </main>

      <Footer />
    </div>
  );
}
