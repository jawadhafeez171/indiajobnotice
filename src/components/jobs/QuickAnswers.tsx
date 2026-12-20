import { JobNotification } from "@/data/jobs";
import { quickAnswers } from "@/lib/job-summary";

// The questions people ask about a notice, answered from its own facts (lib/job-summary quickAnswers): plain
// question headings and one-or-two-sentence answers, the form search answers and AI tools quote.
export function QuickAnswers({ job }: { job: JobNotification }) {
  const items = quickAnswers(job);
  if (!items.length) return null;
  return (
    <section aria-labelledby="quick-answers" className="scroll-mt-[124px] md:scroll-mt-36">
      <h2 id="quick-answers" className="font-serif text-lg sm:text-xl font-bold text-ink">Quick answers</h2>
      <div className="mt-3 divide-y divide-line border-y border-line">
        {items.map((x) => (
          <div key={x.q} className="py-3.5">
            <h3 className="text-[15px] font-semibold text-ink text-pretty">{x.q}</h3>
            <p className="mt-1 max-w-prose text-[15px] leading-relaxed text-ink-2">{x.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
