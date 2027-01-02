"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TelegramLogo, WhatsAppLogo } from "./SocialIcons";

// Floating WhatsApp and Telegram buttons (2 Jan 2027, owner's choice). Like the back-to-top button they show while
// scrolling back up, past one screen, so they never sit over a list being read. The cross hides them for 30 days; a
// channel once opened is not offered again on that device. Nothing is drawn until they are first due.

const KEY = "ijn_channels";
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const NOT_ON = /^\/(signin|account|admin)(\/|$)/;

const CHANNELS = [
  { id: "wa", name: "WhatsApp", href: "https://whatsapp.com/channel/0029Vb9GFwsGzzKXYJyKer1C", Logo: WhatsAppLogo, bg: "bg-[#13853F] hover:bg-[#0E7A3E]" },
  { id: "tg", name: "Telegram", href: "https://t.me/india_jobnotice", Logo: TelegramLogo, bg: "bg-[#1A7DB0] hover:bg-[#156C99]" },
] as const;

type Stored = { closedAt?: number; opened?: string[] };

/** What this device chose before; a close older than 30 days no longer counts. */
function read(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (!v || typeof v !== "object") return {};
    const closedAt = Number(v.closedAt) || 0;
    return { closedAt: Date.now() - closedAt < SNOOZE_MS ? closedAt : 0, opened: Array.isArray(v.opened) ? v.opened : [] };
  } catch {
    return {}; // private mode, or a value we did not write
  }
}

function write(v: Stored) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: hidden for this page only */ }
}

export function FloatingChannels() {
  const allowed = !NOT_ON.test(usePathname() || "/");
  const [visible, setVisible] = useState(false);
  // null until the buttons are first due: the server and the first render draw nothing
  const [stored, setStored] = useState<Stored | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) <= 8 && y > window.innerHeight) return;
      const show = y > window.innerHeight && y < last;
      last = y;
      if (show) setStored((s) => s ?? read());
      setVisible(show);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [allowed]);

  const save = (v: Stored) => { write(v); setStored(v); };

  if (!allowed || !stored || stored.closedAt) return null;
  const left = CHANNELS.filter((c) => !stored.opened?.includes(c.id));
  if (!left.length) return null;

  return (
    <div
      role="group"
      aria-label="Our channels"
      data-nosnippet
      className={cn(
        // over the back-to-top button on wider screens (it is bottom left on phones); under menus and dialogs (z-50);
        // above a job page's Apply bar on phones (globals.css)
        "floating-channels fixed bottom-5 right-4 sm:bottom-20 sm:right-6 z-30 flex flex-col items-center gap-2 print:hidden",
        "transition-[opacity,visibility] duration-200 ease-out motion-reduce:transition-none",
        visible ? "visible opacity-100" : "invisible opacity-0"
      )}
    >
      {left.map(({ id, name, href, Logo, bg }) => (
        <a
          key={id}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Join our ${name} channel (opens in a new tab)`}
          onClick={() => save({ ...stored, opened: [...(stored.opened || []), id] })}
          className={cn("group relative flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2", bg)}
        >
          <Logo className="h-5 w-5" />
          <span aria-hidden className="pointer-events-none absolute right-full mr-2 hidden whitespace-nowrap rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink shadow-sm md:group-hover:block md:group-focus-visible:block">
            Join our {name} channel
          </span>
        </a>
      ))}
      <button
        type="button"
        onClick={() => save({ ...stored, closedAt: Date.now() })}
        aria-label="Hide the channel buttons"
        title="Hide"
        className="group flex h-8 w-11 items-center justify-center focus:outline-none"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-sm group-hover:text-ink group-focus-visible:ring-2 group-focus-visible:ring-navy">
          <X className="h-3.5 w-3.5" aria-hidden />
        </span>
      </button>
    </div>
  );
}
