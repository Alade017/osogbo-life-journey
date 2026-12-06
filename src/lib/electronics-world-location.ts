import { showroomDestinations } from "@/data/showroom-destinations";
import { ELECTRONICS_WORLD_SLUG } from "@/game/electronics-world";
import type { Job } from "@/lib/game";

const { name, description } = showroomDestinations[ELECTRONICS_WORLD_SLUG];

export const electronicsWorldLocation = { slug: ELECTRONICS_WORLD_SLUG, name, description };

export function describeElectronicsWorldJob(job: Job): Job {
  if (job.slug !== "electronics_sales_assistant") return job;

  return {
    ...job,
    description:
      "Help customers compare appliances, TVs, computers, audio equipment and gaming systems at Electronics World.",
  };
}
