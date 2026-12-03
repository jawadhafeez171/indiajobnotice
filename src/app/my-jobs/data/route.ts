import { getAllJobs } from "@/lib/jobs-store";
import { dashboardJobs } from "@/lib/my-jobs";
import { todayIST } from "@/data/jobs";

// The "My jobs" dashboard's data (3 Dec): every open notice's own facts, trimmed. The page itself holds no jobs;
// it loads this once. Built from the cached jobs (tag "jobs"), so each agent refresh renews it (one write).
export const revalidate = 86400;

export async function GET() {
  return Response.json(dashboardJobs(await getAllJobs(), todayIST()));
}
