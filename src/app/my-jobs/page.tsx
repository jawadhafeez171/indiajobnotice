import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { SocialAlertBar } from "@/components/common/SocialAlertBar";
import { MyJobsDashboard } from "@/components/my-jobs/MyJobsDashboard";
import { SITE_OG_IMAGES } from "@/lib/site-image";

// "My jobs" (3 Dec, owner's plan, phase 1): a personal dashboard with no account. The page holds no jobs; the
// dashboard loads /my-jobs/data and checks it against the profile kept in the visitor's browser.

export const metadata = {
  title: "My Jobs: Government Jobs That Fit Your Age, Category and Qualification",
  description: "Enter your date of birth, category and qualification once. See which open government job notifications fit you, checked against each notice's printed limits, with your fee and days left. Saved on your phone only.",
  alternates: { canonical: "https://www.indiajobnotice.com/my-jobs" },
  openGraph: {
    images: SITE_OG_IMAGES,
    title: "My Jobs: which government jobs fit you",
    description: "Open notices checked against your age, category and qualification. Saved on your phone only.",
    url: "https://www.indiajobnotice.com/my-jobs",
    siteName: "India Job Notice",
    locale: "en_IN",
    type: "website",
  },
};

export default function MyJobsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Navbar currentStateSlug="central" />
      <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex-1 w-full space-y-6">
        <Breadcrumbs items={[{ label: "My jobs" }]} className="mb-3" />
        <div className="max-w-3xl">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink tracking-tight">My jobs</h1>
          <p className="mt-2 text-base text-ink-2 leading-relaxed max-w-[62ch]">
            Tell us your age, category and qualification once. Every open notice is checked against what it prints,
            with your fee and the days left. Your details stay on this phone.
          </p>
        </div>
        <MyJobsDashboard />
        <SocialAlertBar />
      </main>
      <Footer />
    </div>
  );
}
