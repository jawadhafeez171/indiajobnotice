import { getAllJobs } from "@/lib/jobs-store";
import { homeListJobs } from "@/lib/list-jobs";

// The home page's whole list (1 Dec): the page itself carries only its first tabs' jobs and loads this when a
// visitor opens another tab or filters. Built from the same cached jobs (tag "jobs"), so each agent refresh renews it.
export const revalidate = 86400;

export async function GET() {
  const jobs = homeListJobs(await getAllJobs());
  return Response.json(jobs);
}
