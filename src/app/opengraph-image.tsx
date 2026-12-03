import { ImageResponse } from "next/og";
import { getAllJobs } from "@/lib/jobs-store";
import { asJpeg, cardFonts } from "@/lib/job-card-image";

// The site's preview picture (home, calendar, category, state and other pages; job pages have their
// own): wordmark, tagline, the kinds of jobs listed, how many are open now, the site and the channels.
export const alt = "India Job Notice: verified government job alerts";
export const size = { width: 1200, height: 630 }; // WhatsApp's large preview (3 Dec)
export const contentType = "image/jpeg";
export const revalidate = 86400; // daily: hourly rebuilds counted as ISR writes (9 Nov)

const NAVY = "#14286b";
const SAFFRON = "#ef7a1a";
const GREEN = "#1f9a4a";
const CREAM = "#fbf8ee";
const FIELDS = ["PSC", "SSC & UPSC", "Engineering", "Medical", "Police", "Defence", "Railways", "Banking", "Teaching"];

export default async function Image() {
  let open = 0;
  try {
    open = (await getAllJobs()).filter((j) => j.status === "APPLY_OPEN" || j.status === "LAST_DATE_NEAR").length;
  } catch {
    open = 0;     // the card still works without the count
  }
  const fonts = await cardFonts();

  return asJpeg(new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CREAM, fontFamily: "Barlow", color: NAVY }}>
        <div style={{ display: "flex", height: 12 }}>
          <div style={{ flex: 1, background: SAFFRON }} />
          <div style={{ flex: 1, background: "#ffffff" }} />
          <div style={{ flex: 1, background: GREEN }} />
        </div>
        <div style={{ display: "flex", flex: 1, padding: "0 56px", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 92, fontWeight: 800, lineHeight: 1 }}>
              <span>INDIA&nbsp;</span>
              <span style={{ color: SAFFRON }}>JOB</span>
              <span>&nbsp;NOTICE</span>
            </div>
            <div style={{ display: "flex", marginTop: 12, fontSize: 40, fontWeight: 600, color: "#4a5578" }}>
              Verified government job alerts · Central and state
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", marginTop: 30, maxWidth: 760 }}>
              {FIELDS.map((f) => (
                <span key={f} style={{ display: "flex", fontSize: 30, fontWeight: 600, color: NAVY, background: "#e4e9f7", padding: "4px 16px", borderRadius: 8, marginRight: 10, marginBottom: 10 }}>
                  {f}
                </span>
              ))}
            </div>
          </div>
          {open > 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", marginLeft: 24 }}>
              <span style={{ fontSize: 140, fontWeight: 800, color: "#c2410c", lineHeight: 1 }}>{open}</span>
              <span style={{ fontSize: 34, fontWeight: 600, color: "#4a5578" }}>jobs open now</span>
            </div>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 72, background: NAVY, color: "#ffffff", padding: "0 56px", fontSize: 30, fontWeight: 600 }}>
          <span>www.indiajobnotice.com</span>
          <span>WhatsApp &amp; Telegram: India Job Notice</span>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  ));
}
