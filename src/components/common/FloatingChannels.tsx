"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TelegramLogo, WhatsAppLogo } from "./SocialIcons";

// Floating WhatsApp and Telegram buttons (2 Jan 2027, owner's choices). Phones: two icons at the bottom left, shown
// while scrolling back up past one screen, so they never sit over a list being read. Wider screens: shown both ways
// past half a screen, in the bottom right corner with back-to-top above them; with their words in a small card where
// there is room for it, as large icons where the card would cover the page. Hidden while the page's own channel links
// (data-channel-links: homepage side column, footer) are on screen. The cross hides them until the page is loaded
// again (moving around the site through its links keeps them hidden); a channel once opened is offered again on that
// device after 30 days. Nothing is drawn until they are first due.

const KEY = "ijn_channels";
const OPENED_MS = 30 * 24 * 60 * 60 * 1000;
const NOT_ON = /^\/(signin|account|admin)(\/|$)/;

const CHANNELS = [
  { id: "wa", name: "WhatsApp", href: "https://whatsapp.com/channel/0029Vb9GFwsGzzKXYJyKer1C", Logo: WhatsAppLogo, bg: "bg-[#13853F] hover:bg-[#0E7A3E]" },
  { id: "tg", name: "Telegram", href: "https://t.me/india_jobnotice", Logo: TelegramLogo, bg: "bg-[#1A7DB0] hover:bg-[#156C99]" },
] as const;

/** When each channel was opened on this device: { wa: 1798888275028 }. */
type Opened = Record<string, number>;

/** Channels opened in the last 30 days. A value of the first version ({ closedAt, opened: ["wa"] }) has no dates and
 * counts as none. */
function read(): Opened {
  const out: Opened = {};
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    for (const { id } of CHANNELS) {
      const at = Number(v?.[id]) || 0;
      if (at && Date.now() - at < OPENED_MS) out[id] = at;
    }
  } catch { /* private mode, or a value we did not write */ }
  return out;
}

/** Notes that a channel was opened now. */
function markOpened(before: Opened, id: string): Opened {
  const v = { ...before, [id]: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: hidden for this page only */ }
  return v;
}

const onScreen = (el: Element, top = 0) => {
  const r = el.getBoundingClientRect();
  return r.height > 0 && r.bottom > top && r.top < window.innerHeight;
};

/** Room for the worded card: beside the page's 1168px column, or on a job page under its At a glance box. */
function hasRoom(): boolean {
  if (window.innerWidth >= 1680) return true;
  const side = window.innerWidth >= 1280 ? document.querySelector("[data-glance]") : null;
  return !!side && side.getBoundingClientRect().bottom < window.innerHeight - 190;
}

export function FloatingChannels() {
  const allowed = !NOT_ON.test(usePathname() || "/");
  const [visible, setVisible] = useState(false);
  const [wide, setWide] = useState(false);
  // null until the buttons are first due: the server and the first render draw nothing
  const [opened, setOpened] = useState<Opened | null>(null);
  const [closed, setClosed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!allowed) return;
    let last = window.scrollY;
    let up = false;
    const update = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 8) {
        up = y < last;
        last = y;
      }
      const phone = window.innerWidth < 768;
      const due = phone ? up && y > window.innerHeight : y > window.innerHeight / 2;
      const show = due && ![...document.querySelectorAll("[data-channel-links]")].some((el) => onScreen(el, 64));
      if (show) {
        setOpened((o) => o ?? read());
        setWide(!phone && hasRoom());
      }
      setVisible(show);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [allowed]);

  const left = allowed && opened && !closed ? CHANNELS.filter((c) => !opened[c.id]) : [];
  const count = left.length;

  // wider screens: back-to-top sits above the buttons while they show (globals.css)
  useEffect(() => {
    const h = visible && count ? box.current?.offsetHeight || 0 : 0;
    document.body.style.setProperty("--channels-h", h ? `${h + 12}px` : "0px");
  }, [visible, wide, count]);

  if (!count) return null;

  const open = (id: string) => setOpened(markOpened(opened || {}, id));
  const close = (
    <button
      type="button"
      onClick={() => setClosed(true)}
      aria-label="Hide the channel buttons"
      title="Hide"
      className={cn("group flex h-8 items-center justify-center focus:outline-none", wide ? "-mr-1.5 w-8" : "w-11")}
    >
      <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-muted group-hover:text-ink group-focus-visible:ring-2 group-focus-visible:ring-navy", !wide && "border border-line bg-surface shadow-sm")}>
        <X className="h-3.5 w-3.5" aria-hidden />
      </span>
    </button>
  );
  const focus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2";

  return (
    <div
      ref={box}
      role="group"
      aria-label="Our channels"
      data-nosnippet
      className={cn(
        // under menus and dialogs (z-50); above a job page's Apply bar on phones (globals.css)
        "floating-channels fixed bottom-5 left-4 md:bottom-6 md:left-auto md:right-6 z-30 print:hidden",
        "transition-[opacity,visibility] duration-200 ease-out motion-reduce:transition-none",
        wide ? "w-56 rounded-xl border border-line bg-surface p-3 pt-1.5 shadow-lg" : "flex flex-col items-center gap-2.5 md:gap-3",
        visible ? "visible opacity-100" : "invisible opacity-0"
      )}
    >
      {wide ? (
        <>
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink">Get new jobs first</p>
            {close}
          </div>
          <div className="mt-1 space-y-2">
            {left.map(({ id, name, href, Logo, bg }) => (
              <a key={id} href={href} target="_blank" rel="noreferrer" onClick={() => open(id)}
                aria-label={`Join on ${name} (opens in a new tab)`}
                className={cn("flex min-h-[46px] items-center gap-2.5 rounded-lg px-3.5 text-[15px] font-bold text-white transition-colors", focus, bg)}>
                <Logo className="h-5 w-5 shrink-0" />Join on {name}
              </a>
            ))}
          </div>
        </>
      ) : (
        <>
          {left.map(({ id, name, href, Logo, bg }) => (
            <a key={id} href={href} target="_blank" rel="noreferrer" onClick={() => open(id)}
              aria-label={`Join our ${name} channel (opens in a new tab)`}
              className={cn("group relative mb-1.5 flex h-[50px] w-[50px] items-center justify-center rounded-full border-2 border-white text-white shadow-[0_3px_12px_rgba(0,0,0,0.32)] transition-colors md:mb-0 md:h-14 md:w-14", focus, bg)}>
              <Logo className="h-6 w-6 md:h-7 md:w-7" />
              <span aria-hidden className="absolute -bottom-2 rounded-full border border-line bg-surface px-1.5 text-[11px] font-bold leading-4 text-ink shadow-sm md:hidden">Join</span>
              <span aria-hidden className="pointer-events-none absolute right-full mr-2 hidden whitespace-nowrap rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-semibold text-ink shadow-sm md:group-hover:block md:group-focus-visible:block">
                Join our {name} channel
              </span>
            </a>
          ))}
          {close}
        </>
      )}
    </div>
  );
}
