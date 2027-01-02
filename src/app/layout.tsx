import { safeJson } from "@/lib/json-ld";
import { ClockPin } from "@/components/common/ClockPin";
import { renderedNow } from "@/lib/clock";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import Script from "next/script";
import { THEME_SCRIPT } from "@/lib/theme";

// Google Analytics 4: loads only when the Measurement ID (G-...) is set in Vercel's env.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
import { FloatingChannels } from "@/components/common/FloatingChannels";
import { ScrollToTop } from "@/components/common/ScrollToTop";
import { SavePrompt } from "@/components/account/SavePrompt";
import "./globals.css";
import { YEAR } from "@/lib/year";

// one typeface for the whole site; next/font serves it from our own domain with a size-matched fallback
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--font-inter" });


export const metadata: Metadata = {
  metadataBase: new URL("https://www.indiajobnotice.com"),
  alternates: {
    canonical: "https://www.indiajobnotice.com",
  },
  title: {
    template: "%s | India Job Notice",
    default: "India Job Notice - Government Job Notifications, Admit Cards & Results",
  },
  description:
    "Government job notifications from official sources: last dates, eligibility, admit cards, exam dates and results for central and state recruitments.",
  keywords: [
    "Sarkari Result",
    "Govt Job Notification",
    "UPPSC",
    "BPSC",
    "SSC CGL",
    "Railway RRB",
    "State Govt Jobs",
    `Admit Card ${YEAR}`,
    "indiajobnotice.com",
    "www.indiajobnotice.com",
  ],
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
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  // Google Search shows a site icon from the home page's icon links: a PNG of a multiple of 48 px is what it asks
  // for (25 Nov: only the .ico was linked and Google still showed the old icon six days after the 19 Nov change)
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
  verification: {
    google: "bhNS8zo6HRRVldr5jxE-UYvaWOCLUJ_uSYvithbIeM4",
    // Bing Webmaster Tools (22 Dec 2026)
    other: { "msvalidate.01": "F1ABCEDDB84DB4A4408FD87A6645CF24" },
  },
};

// Google shows the site name from WebSite data on the home page (otherwise it falls back to the
// domain); the Organization logo can appear next to it. Keep the name the same everywhere:
// titles, og:site_name and here.
const websiteSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.indiajobnotice.com/#website",
      name: "India Job Notice",
      alternateName: ["IndiaJobNotice", "IndiaJobNotice.com"],
      url: "https://www.indiajobnotice.com/",
      publisher: { "@id": "https://www.indiajobnotice.com/#organization" },
    },
    {
      "@type": "Organization",
      "@id": "https://www.indiajobnotice.com/#organization",
      name: "India Job Notice",
      url: "https://www.indiajobnotice.com/",
      logo: "https://www.indiajobnotice.com/icon.png",
      sameAs: ["https://t.me/india_jobnotice", "https://whatsapp.com/channel/0029Vb9GFwsGzzKXYJyKer1C", "https://www.instagram.com/indiajobnotice1/", "https://www.youtube.com/@Indiajobnotice"],
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full scroll-smooth ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* a visitor who chose dark mode gets it before the page draws (ThemeToggle) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJson(websiteSchema),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-canvas text-ink antialiased">
        {/* dates in the cached HTML and in the browser agree while it hydrates (src/lib/clock.ts) */}
        <ClockPin renderedAt={renderedNow()} />
        {children}
        <ScrollToTop />
        <FloatingChannels />
        <SavePrompt />
        <Analytics />
      </body>
      {/* analytics after the page has loaded and gone quiet (1 Dec: gtag's 180 KB held the main thread ~1 s on phones) */}
      {GA_ID ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />
          <Script id="ga-init" strategy="lazyOnload">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
          </Script>
        </>
      ) : null}
    </html>
  );
}
