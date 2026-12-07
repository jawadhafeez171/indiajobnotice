import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import React from "react";
import { Metadata } from "next";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { ShieldCheck, Lock, Eye, FileText, ExternalLink, Mail } from "lucide-react";
import { SITE_OG_IMAGES } from "@/lib/site-image";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Official privacy policy for IndiaJobNotice.com. Explains data protection practices, log files, Google Analytics, cookie policies, Google AdSense & DoubleClick DART cookies, and user rights.",
  alternates: {
    canonical: "https://www.indiajobnotice.com/privacy-policy",
  },
  openGraph: {
    images: SITE_OG_IMAGES,
    title: "Privacy Policy - India Job Notice",
    description: "Data protection, cookies, and transparency practices on IndiaJobNotice.com.",
    url: "https://www.indiajobnotice.com/privacy-policy",
    siteName: "India Job Notice",
    locale: "en_IN",
    type: "website",
  },
};

export default function PrivacyPolicyPage() {
  const lastUpdated = "December 8, 2026";

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar />

      {/* Editorial Header */}
      <section className="border-b border-line bg-subtle py-8 sm:py-10 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <Breadcrumbs items={[{ label: "Privacy policy" }]} className="mb-3" />

          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink tracking-tight">
            Privacy Policy
          </h1>

          <p className="mt-2 text-xs text-muted font-semibold">
            Effective Date & Last Updated: <strong>{lastUpdated}</strong>
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 py-10 flex-1 w-full space-y-8 text-sm text-ink-2 leading-relaxed">
        
        {/* Core Commitment Box */}
        <div className="bg-surface rounded-lg border border-line p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2.5 font-serif font-bold text-ink text-base">
            <ShieldCheck className="w-5 h-5 text-green" />
            <h2>Our Core Privacy Commitment to Aspirants</h2>
          </div>
          <p className="text-xs text-ink-2 leading-relaxed">
            At <strong>IndiaJobNotice.com</strong>, accessible from <a href="https://www.indiajobnotice.com" className="text-navy underline">https://www.indiajobnotice.com</a>, the privacy of our visitors is of paramount importance to us. As an independent public career notice directory, we provide open access to employment notifications without requiring candidate registration, logins, or fees. This Privacy Policy outlines the types of information recorded and how we utilize it in full compliance with Indian and international privacy standards.
          </p>
        </div>

        {/* 1. Information We Collect */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink border-b border-line pb-2">
            1. Information We Collect
          </h2>
          <p>
            Everything on IndiaJobNotice.com can be used without an account. Signing in is optional and only keeps your saved jobs on every device. We never ask for phone numbers or identity proofs (such as Aadhaar, PAN, or voter IDs).
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs text-ink-2">
            <li>
              <strong>Standard Log Files:</strong> Like most standard websites, we utilize log files. Information recorded includes internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamps, referring/exit pages, and number of clicks. This data is not linked to any personally identifiable information and is used exclusively for analyzing traffic patterns, administering the platform, and mitigating denial-of-service threats.
            </li>
            <li>
              <strong>Google Analytics:</strong> We use Google Analytics 4, a web analytics service provided by Google, to understand how visitors use the site (pages viewed, time on page, device and browser type, approximate location and how visitors found us). Google Analytics sets cookies in your browser and sends this usage data to Google; we receive only aggregated reports and do not use it to identify you. Google&apos;s use of this data is described in{" "}
              <a href="https://policies.google.com/technologies/partner-sites" className="text-navy underline" target="_blank" rel="noopener noreferrer">How Google uses information from sites that use its services</a>. You can block it with the{" "}
              <a href="https://tools.google.com/dlpage/gaoptout" className="text-navy underline" target="_blank" rel="noopener noreferrer">Google Analytics opt-out browser add-on</a>{" "}
              or by blocking cookies in your browser settings. We also use Vercel Web Analytics, which counts page views without cookies.
            </li>
            <li>
              <strong>Account (optional):</strong> If you sign in, we keep your email address, your name and profile picture address when you sign in with Google, the date the account was made, and the IDs of the jobs you save. Sign-in codes are sent by email through Resend, our email provider. To limit abuse we record, for one day, when a code was sent or a wrong code was entered, with the email address and IP address. You can delete your account on the Your account page; your email, name and the saved jobs kept with the account are then removed.
            </li>
            <li>
              <strong>Direct Correspondence:</strong> If you contact our editorial team via email (e.g., to report an errata or request assistance), we may retain your email address and message history solely to reply and correct the circular. We never share or sell correspondence lists.
            </li>
          </ul>
        </section>

        {/* 2. Advertising & Google AdSense Disclosure */}
        <section className="space-y-3 bg-surface p-5 rounded-lg border border-line">
          <div className="flex items-center gap-2 text-saffron">
            <Eye className="w-5 h-5" />
            <h2 className="font-serif text-xl font-bold text-ink">
              2. Third-Party Advertising & Google AdSense
            </h2>
          </div>
          <p>
            To keep all recruitment notices, eligibility tools, and district directories 100% free for students and job aspirants across India without charging subscription fees, IndiaJobNotice displays third-party advertisements, primarily through <strong>Google AdSense</strong>.
          </p>
          <div className="space-y-2 text-xs text-ink-2 pl-2 border-l-2 border-saffron-bright">
            <p>
              <strong>Google DoubleClick DART Cookies:</strong> Google is a third-party vendor on our site. Google uses cookies, including DART cookies, to serve ads to our site visitors based upon their visit to www.indiajobnotice.com and other sites on the internet.
            </p>
            <p>
              <strong>User Opt-Out Rights:</strong> Visitors may choose to decline the use of DART cookies by visiting the Google Ad and Content Network Privacy Policy at the following URL:{" "}
              <a 
                href="https://policies.google.com/technologies/ads" 
                target="_blank" 
                rel="noreferrer" 
                className="text-navy underline font-medium inline-flex items-center gap-1"
              >
                <span>Google Ads Privacy Policy</span>
                <ExternalLink className="w-3 h-3" />
              </a>.
            </p>
            <p>
              You can also opt out of personalized advertising from participating networks by visiting{" "}
              <a 
                href="https://www.aboutads.info/choices/" 
                target="_blank" 
                rel="noreferrer" 
                className="text-navy underline font-medium"
              >
                AboutAds.info Choices
              </a>.
            </p>
          </div>
          <p className="text-xs text-muted">
            Third-party ad servers or ad networks use technology in their respective advertisements and links that appear on IndiaJobNotice, which are sent directly to users&apos; browsers. They automatically receive your IP address when this occurs. These technologies (such as cookies, JavaScript, or Web Beacons) are used to measure the effectiveness of their advertising campaigns and/or to personalize the advertising content you see. IndiaJobNotice has no access to or control over cookies used by third-party advertisers.
          </p>
        </section>

        {/* 3. Cookies and Local Storage */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink border-b border-line pb-2">
            3. Cookies & Local Browser Storage
          </h2>
          <p>
            IndiaJobNotice utilizes minimal first-party browser storage exclusively for user-requested convenience features:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-ink-2">
            <li>
              <strong>Saved jobs:</strong> When you save a job, its ID is kept on your device via <code>localStorage</code>. If you are not signed in, it never leaves your device. If you are signed in, the list is also kept with your account so it is the same on every device.
            </li>
            <li>
              <strong>Sign-in cookies:</strong> When you sign in, we set a cookie that keeps you signed in (for up to 60 days, or until you sign out) and a small cookie that tells our pages to load your account. They are not used for advertising or tracking.
            </li>
            <li>
              <strong>State Filter Preferences:</strong> Used to remember your preferred state or district hub for rapid navigation.
            </li>
          </ul>
          <p className="text-xs text-muted">
            You can choose to disable cookies through your individual browser options. Detailed information about cookie management with specific web browsers can be found at the browsers&apos; respective websites.
          </p>
        </section>

        {/* 4. Third-Party Websites & External Links */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink border-b border-line pb-2">
            4. External Government Portals
          </h2>
          <p>
            IndiaJobNotice contains links to external official government websites, such as the Union Public Service Commission (<code>upsc.gov.in</code>), Staff Selection Commission (<code>ssc.gov.in</code>), state public service commissions, District Court portals (<code>*.ecourts.gov.in</code>), and District Collectorate sites (<code>*.nic.in</code>).
          </p>
          <p className="text-xs text-ink-2">
            Please be aware that IndiaJobNotice has no control over the content, privacy policies, or practices of any external sites. We strongly encourage you to review the privacy statement of every website you visit before providing any personal information.
          </p>
        </section>

        {/* 5. Children's Information Protection */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink border-b border-line pb-2">
            5. Children&apos;s Information
          </h2>
          <p>
            Another part of our priority is adding protection for children while using the internet. IndiaJobNotice does not knowingly collect any Personal Identifiable Information from children under the age of 13. If you believe that a child has provided personal information on our website, we strongly encourage you to contact us immediately and we will promptly remove such information from our records.
          </p>
        </section>

        {/* 6. Indian DPDP Act 2023 & International Rights */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold text-ink border-b border-line pb-2">
            6. Digital Personal Data Protection (DPDP) & User Rights
          </h2>
          <p>
            Under applicable data protection legislation (including India&apos;s Digital Personal Data Protection Act, 2023 and international standards such as GDPR/CCPA where applicable), every user is entitled to the following rights:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-ink-2">
            <li><strong>Right to Access:</strong> You have the right to request copies of any personal correspondence or data we hold.</li>
            <li><strong>Right to Rectification:</strong> You have the right to request that we correct any information you believe is inaccurate.</li>
            <li><strong>Right to Erasure:</strong> You have the right to request that we erase your personal contact records, under certain conditions.</li>
          </ul>
        </section>

        {/* 7. Contact & Grievance Redressal */}
        <section className="bg-surface rounded-lg border border-line p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-navy">
            <Mail className="w-5 h-5" />
            <h2 className="font-serif text-lg font-bold text-ink">
              7. Grievance Officer & Contact Information
            </h2>
          </div>
          <p className="text-xs text-ink-2">
            If you have any questions, concerns, or requests regarding this Privacy Policy or our compliance practices, please contact our designated Grievance Officer:
          </p>
          <div className="text-xs space-y-1 bg-subtle p-3 rounded border border-line text-ink font-semibold">
            <p><strong>Entity:</strong> IndiaJobNotice.com Editorial & Compliance Team</p>
            <p><strong>Email:</strong> <a href="mailto:indiajobnotice@gmail.com" className="text-navy underline">indiajobnotice@gmail.com</a></p>
            <p><strong>Response Time:</strong> Within 48 hours for privacy or errata queries.</p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
