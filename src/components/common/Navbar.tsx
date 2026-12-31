"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu, X, Bookmark, Briefcase, CalendarDays, UserCheck, BarChart3, Calculator, Building2, MapPin, ChevronRight, ChevronDown,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { StateSelectorModal } from "./StateSelectorModal";
import { StateQuickStrip } from "./StateQuickStrip";
import { WatchlistDrawer } from "./WatchlistDrawer";
import { AccountButton, AccountMenuRow } from "@/components/account/AccountButton";
import { ThemeMenuRow, ThemeToggle } from "@/components/common/ThemeToggle";
import { TelegramLogo, WhatsAppLogo, InstagramLogo, YouTubeLogo, INSTAGRAM_URL, YOUTUBE_URL } from "./SocialIcons";
import { askSignIn, useWatchlist } from "@/lib/watchlist";
import { hasAccountHint } from "@/lib/account-hint";
import { getStateBySlug } from "@/config/states";
import { getStateSubdomainUrl, getCentralPortalUrl } from "@/lib/subdomains";

const TELEGRAM = "https://t.me/india_jobnotice";
const WHATSAPP = "https://whatsapp.com/channel/0029Vb9GFwsGzzKXYJyKer1C";

// the six most asked for first; the rest behind "More"
const BROWSE = [
  { href: "/qualification/10th-pass", label: "10th pass" },
  { href: "/qualification/12th-pass", label: "12th pass" },
  { href: "/qualification/graduate", label: "Graduate" },
  { href: "/railway-jobs", label: "Railways" },
  { href: "/banking-jobs", label: "Banks" },
  { href: "/police-defense-jobs", label: "Police & defence" },
  { href: "/qualification/diploma", label: "Diploma" },
  { href: "/engineering-jobs", label: "Engineering" },
  { href: "/teaching-jobs", label: "Teaching" },
  { href: "/doctor-jobs", label: "Doctors" },
  { href: "/nursing-jobs", label: "Nursing" },
  { href: "/it-jobs", label: "IT jobs" },
  { href: "/organisations/ssc", label: "SSC" },
  { href: "/organisations/upsc", label: "UPSC" },
];

interface Props {
  currentStateSlug?: string;
  /** Job pages: no state bar on phones (it changes the site, not the notice; the menu still can). */
  compact?: boolean;
}

// the same names in the desktop bar and the phone menu
const PAGES = [
  { href: "/my-jobs", label: "My jobs", menuLabel: "My jobs: what fits my profile", icon: UserCheck },
  { href: "/calendar", label: "Calendar", menuLabel: "Calendar of last dates and exams", icon: CalendarDays },
  { href: "/vacancies", label: "Vacancies", menuLabel: "Vacancies by qualification", icon: BarChart3 },
  { href: "/calculator", label: "Age calculator", menuLabel: "Age calculator", icon: Calculator },
  { href: "/directory", label: "Commissions & boards", menuLabel: "Commissions & boards", icon: Building2 },
];

export function Navbar({ currentStateSlug, compact = false }: Props) {
  const pathname = usePathname() || "/";
  const [allBrowse, setAllBrowse] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);
  // saved jobs are for signed-in visitors; anyone else is asked to sign in (26 Dec, owner's choice)
  const openSaved = () => {
    if (hasAccountHint()) setIsWatchlistOpen(true);
    else askSignIn("saved");
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const { savedCount } = useWatchlist();

  const currentState = currentStateSlug && currentStateSlug !== "central"
    ? getStateBySlug(currentStateSlug)
    : null;
  const jobsHref = currentState ? getStateSubdomainUrl(currentState.slug) : getCentralPortalUrl();

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // menu open: focus goes into it and stays there, Esc closes it, the page behind does not scroll
  // and cannot be reached; on close focus returns to the menu button
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const trigger = menuButtonRef.current;
    menuCloseRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setMobileMenuOpen(false);
      if (e.key !== "Tab" || !menuRef.current) return;
      const items = [...menuRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const behind = [document.querySelector("header"), document.getElementById("main-content"), document.querySelector("footer")];
    behind.forEach((el) => el?.setAttribute("inert", ""));
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      behind.forEach((el) => el?.removeAttribute("inert"));
      trigger?.focus();
    };
  }, [mobileMenuOpen]);

  // "More" closes on a click outside it or on Esc
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  // phones, job pages (they carry the "On this page" links): the header slides away while reading down and comes
  // back on any scroll up, so the page is not a third chrome (11 Dec critique, round 8: header, section links and
  // Apply bar took 21-27% of the screen). Near the top, with the menu open or with focus in the header it stays.
  useEffect(() => {
    // every job page, with or without section links (12 Dec critique, round 10: KPSC kept a fixed header)
    if (!document.querySelector("[data-job-page]")) return;
    const body = document.body;
    const phone = window.matchMedia("(max-width: 767px)");
    let last = window.scrollY;
    const set = (hide: boolean) => {
      if (hide) body.setAttribute("data-header-hidden", "");
      else body.removeAttribute("data-header-hidden");
    };
    const onScroll = () => {
      const y = window.scrollY;
      const d = y - last;
      if (Math.abs(d) < 8) return;
      last = y;
      const header = document.querySelector("header");
      set(phone.matches && y > 160 && d > 0 && !header?.contains(document.activeElement) && body.style.overflow !== "hidden");
    };
    const onFocus = (e: FocusEvent) => {
      if ((e.target as Element | null)?.closest?.("header")) set(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocus);
      set(false);
    };
  }, [pathname]);

  // other parts of the page can open the state picker ("Choose your state")
  useEffect(() => {
    const open = () => setIsModalOpen(true);
    window.addEventListener("ijn:open-states", open);
    return () => window.removeEventListener("ijn:open-states", open);
  }, []);

  const close = () => setMobileMenuOpen(false);
  const menuLinks = [
    { href: jobsHref, label: currentState ? `${currentState.name} jobs` : "All jobs", icon: Briefcase },
    ...PAGES.map((pg) => ({ href: pg.href, label: pg.menuLabel, icon: pg.icon })),
  ];
  const isHere = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const onJobs = pathname === "/" || pathname.startsWith("/state/");

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-3 focus:rounded-lg focus:bg-navy-solid focus:text-white focus:font-bold"
      >
        Skip to main content
      </a>
      <header data-nosnippet className="site-header sticky top-0 z-40 on-dark bg-masthead shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 h-16">
            {/* Logo */}
            <a href={getCentralPortalUrl()} className="flex flex-col justify-center min-h-[48px] min-w-0 shrink group hover:opacity-95" title="India Job Notice home">
              <BrandLogo variant="light" height={22} sizeClass="h-[17px] sm:h-[22px]" />
              <span className="mt-0.5 text-[11px] sm:text-[12px] leading-none font-semibold tracking-wide text-on-navy whitespace-nowrap">
                Verified government job alerts
              </span>
            </a>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 2xl:gap-2 text-[13px] xl:text-sm text-white/90 font-semibold">
              <a
                href={jobsHref}
                aria-current={onJobs ? "page" : undefined}
                className={`relative whitespace-nowrap py-2 px-2 xl:px-2.5 rounded-lg hover:text-white hover:bg-white/10 transition-colors ${onJobs ? "text-white" : ""}`}
              >
                Jobs
                {onJobs && <span className="absolute left-2 right-2 xl:left-2.5 xl:right-2.5 -bottom-[11px] h-[3px] rounded-full bg-saffron-bright" aria-hidden />}
              </a>
              {PAGES.map((pg) => (
                <Link prefetch={false}
                  key={pg.href}
                  href={pg.href}
                  aria-current={isHere(pg.href) ? "page" : undefined}
                  className={`relative whitespace-nowrap py-2 px-2 xl:px-2.5 rounded-lg hover:text-white hover:bg-white/10 transition-colors ${isHere(pg.href) ? "text-white" : ""}`}
                >
                  {pg.label}
                  {isHere(pg.href) && <span className="absolute left-2 right-2 xl:left-2.5 xl:right-2.5 -bottom-[11px] h-[3px] rounded-full bg-saffron-bright" aria-hidden />}
                </Link>
              ))}
              <div ref={moreRef} className="relative z-40">
                <button
                  type="button"
                  onClick={() => setMoreOpen(!moreOpen)}
                  aria-expanded={moreOpen}
                  aria-controls="more-menu"
                  className="flex items-center gap-1 whitespace-nowrap py-2 px-2 xl:px-2.5 rounded-lg hover:text-white hover:bg-white/10 transition-colors"
                >
                  More <ChevronDown className={`w-4 h-4 transition-transform ${moreOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                <div
                  id="more-menu"
                  hidden={!moreOpen}
                  className="absolute right-0 top-full mt-4 w-56 py-2 rounded-xl border border-line bg-surface shadow-lg"
                >
                  {BROWSE.map((b) => (
                    <a
                      key={b.href}
                      href={b.href}
                      onClick={() => setMoreOpen(false)}
                      className="block px-4 py-2.5 text-sm font-semibold text-ink-2 hover:bg-subtle hover:text-navy"
                    >
                      {b.label}
                    </a>
                  ))}
                </div>
              </div>
              <span className="flex items-center gap-2 ml-2 xl:ml-3">
                <a
                  href={TELEGRAM}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 min-h-[40px] rounded-lg border border-white/35 text-white hover:bg-white/10 transition-colors"
                  title="Free job alerts on Telegram"
                  aria-label="Free job alerts on Telegram"
                >
                  <TelegramLogo className="w-4 h-4 text-[#5BB8F0]" />
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-10 min-h-[40px] rounded-lg bg-instagram transition-[filter]"
                  title="Job reels on Instagram"
                  aria-label="India Job Notice on Instagram"
                >
                  <InstagramLogo className="w-4 h-4" />
                </a>
                <button
                  onClick={openSaved}
                  className="relative flex items-center justify-center w-10 min-h-[40px] rounded-lg border border-white/35 text-white hover:bg-white/10 transition-colors"
                  title="Jobs you saved"
                  aria-label={savedCount > 0 ? `Saved jobs (${savedCount})` : "Saved jobs"}
                >
                  <Bookmark className={`w-4 h-4 ${savedCount > 0 ? "fill-saffron-bright text-saffron-bright" : ""}`} />
                  {savedCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-saffron-solid text-white text-[10px] font-bold flex items-center justify-center leading-none" aria-hidden>
                      {savedCount}
                    </span>
                  )}
                </button>
                <ThemeToggle
                  className="flex items-center justify-center w-10 min-h-[40px] rounded-lg border border-white/35 text-white hover:bg-white/10 transition-colors"
                  iconClass="w-4 h-4"
                />
                <AccountButton />
              </span>
            </nav>

            {/* Phone and tablet: Instagram, Telegram, saved jobs, light/dark (480px+; else in the menu), menu */}
            <div className="flex items-center gap-1.5 lg:hidden shrink-0">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-[400px]:flex w-9 h-9 items-center justify-center rounded-md bg-instagram"
                aria-label="India Job Notice on Instagram"
              >
                <InstagramLogo className="w-[18px] h-[18px]" />
              </a>
              <a
                href={TELEGRAM}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/30 text-[#5BB8F0] active:bg-white/10"
                aria-label="Free job alerts on Telegram"
              >
                <TelegramLogo className="w-[18px] h-[18px]" />
              </a>
              <button
                onClick={openSaved}
                className="relative w-9 h-9 flex items-center justify-center rounded-md border border-white/30 text-white active:bg-white/10"
                aria-label="Saved jobs"
              >
                <Bookmark className={`w-[18px] h-[18px] ${savedCount > 0 ? "fill-saffron-bright text-saffron-bright" : ""}`} />
                {savedCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-saffron-solid text-white text-[10px] font-bold flex items-center justify-center">
                    {savedCount}
                  </span>
                )}
              </button>
              <ThemeToggle className="hidden min-[480px]:flex w-9 h-9 items-center justify-center rounded-md border border-white/30 text-white active:bg-white/10" iconClass="w-[18px] h-[18px]" />
              <button
                ref={menuButtonRef}
                onClick={() => setMobileMenuOpen(true)}
                className="w-9 h-9 flex items-center justify-center rounded-md border border-white/30 text-white active:bg-white/10"
                aria-label="Open menu"
                aria-expanded={mobileMenuOpen}
                aria-controls="site-menu"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>
        </div>

        {/* desktop: the state bar is part of the pinned header */}
        <div className="hidden md:block">
          <StateQuickStrip currentStateSlug={currentStateSlug} onOpenSelector={() => setIsModalOpen(true)} />
        </div>
      </header>
      {/* phones: the state bar scrolls away (only the top row stays pinned); none on job pages */}
      {!compact && (
        <div className="md:hidden">
          <StateQuickStrip currentStateSlug={currentStateSlug} onOpenSelector={() => setIsModalOpen(true)} />
        </div>
      )}

      {/* Menu: a panel that slides in from the right (outside the header, whose blur would clip it) */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        aria-hidden={!mobileMenuOpen}
        inert={!mobileMenuOpen}
      >
        <div className="absolute inset-0 bg-navy-deep/60" onClick={close} />
        <div
          ref={menuRef}
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute right-0 inset-y-0 w-[86%] max-w-sm bg-surface shadow-2xl flex flex-col transition-transform duration-200 ${mobileMenuOpen ? "translate-x-0" : "translate-x-full"}`}
        >
          <div className="flex items-center justify-between px-4 h-16 border-b border-line shrink-0">
            <span className="font-serif text-lg font-bold text-ink">Menu</span>
            <button
              ref={menuCloseRef}
              onClick={close}
              className="w-11 h-11 -mr-2 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-subtle"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-6">
            {/* state */}
            <button
              onClick={() => {
                close();
                setIsModalOpen(true);
              }}
              className="w-full flex items-center justify-between gap-2 px-3 min-h-[52px] rounded-xl bg-navy-tint border border-navy-line text-left"
            >
              <span className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-navy shrink-0" />
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted">Your state</span>
                  <span className="block font-bold text-navy truncate">{currentState ? currentState.name : "All India"}</span>
                </span>
              </span>
              <span className="text-sm font-semibold text-navy shrink-0">Change</span>
            </button>

            {/* main pages */}
            <ul className="-mx-1">
              {menuLinks.map(({ href, label, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={close}
                    aria-current={isHere(href) ? "page" : undefined}
                    className={`flex items-center gap-3 px-1 min-h-[48px] rounded-lg text-[15px] font-semibold hover:bg-subtle active:bg-subtle ${isHere(href) ? "text-navy" : "text-ink"}`}
                  >
                    <Icon className="w-5 h-5 text-navy shrink-0" />
                    <span className="flex-1">{label}</span>
                    <ChevronRight className="w-4 h-4 text-faint" />
                  </a>
                </li>
              ))}
              <li>
                <button
                  onClick={() => {
                    close();
                    openSaved();
                  }}
                  className="w-full flex items-center gap-3 px-1 min-h-[48px] rounded-lg text-[15px] font-semibold text-ink hover:bg-subtle active:bg-subtle text-left"
                >
                  <Bookmark className="w-5 h-5 text-navy shrink-0" />
                  <span className="flex-1">Saved jobs</span>
                  {savedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[12px] font-bold bg-saffron-solid text-white">{savedCount}</span>
                  )}
                  <ChevronRight className="w-4 h-4 text-faint" />
                </button>
              </li>
              <li>
                <AccountMenuRow onNavigate={close} />
              </li>
              <li>
                <ThemeMenuRow />
              </li>
            </ul>

            {/* browse */}
            <div>
              <h3 className="text-sm font-bold text-ink mb-2">Browse jobs by</h3>
              <div className="flex flex-wrap gap-2">
                {(allBrowse ? BROWSE : BROWSE.slice(0, 6)).map((b) => (
                  <Link prefetch={false}
                    key={b.href}
                    href={b.href}
                    onClick={close}
                    className="px-3.5 min-h-[44px] flex items-center rounded-full border border-line bg-subtle text-sm font-semibold text-ink-2 hover:border-navy hover:text-navy"
                  >
                    {b.label}
                  </Link>
                ))}
                {!allBrowse && (
                  <button
                    type="button"
                    onClick={() => setAllBrowse(true)}
                    className="px-3.5 min-h-[44px] flex items-center rounded-full text-sm font-semibold text-navy underline underline-offset-2"
                  >
                    More
                  </button>
                )}
              </div>
            </div>

            {/* alerts */}
            <div>
              <h3 className="text-sm font-bold text-ink mb-2">Free job alerts</h3>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={TELEGRAM}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={close}
                  className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#1A7DB0] active:bg-[#156C99] text-white font-bold text-sm"
                >
                  <TelegramLogo className="w-4 h-4" />
                  Telegram
                </a>
                <a
                  href={WHATSAPP}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={close}
                  className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#13853F] active:bg-[#0E7A3E] text-white font-bold text-sm"
                >
                  <WhatsAppLogo className="w-4 h-4" />
                  WhatsApp
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={close}
                  className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-instagram font-bold text-sm"
                >
                  <InstagramLogo className="w-4 h-4" />
                  Instagram
                </a>
                <a
                  href={YOUTUBE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={close}
                  className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#CC0000] active:bg-[#B00000] text-white font-bold text-sm"
                >
                  <YouTubeLogo className="w-4 h-4" />
                  YouTube
                </a>
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t border-line px-4 py-1 flex items-center justify-center gap-5 text-[13px] text-muted">
            <Link prefetch={false} href="/about" onClick={close} className="inline-flex items-center min-h-[44px] hover:text-navy">About</Link>
            <Link prefetch={false} href="/editorial-policy" onClick={close} className="inline-flex items-center min-h-[44px] hover:text-navy">How we check notices</Link>
            <Link prefetch={false} href="/contact" onClick={close} className="inline-flex items-center min-h-[44px] hover:text-navy">Contact</Link>
          </div>
        </div>
      </div>

      {/* State Selector Dialog */}
      <StateSelectorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentStateSlug={currentStateSlug}
      />

      {/* Saved jobs drawer */}
      <WatchlistDrawer
        isOpen={isWatchlistOpen}
        onClose={() => setIsWatchlistOpen(false)}
      />
    </>
  );
}
