// Fixed workstations inside Elegance Tech Hub. Each job's shift is performed at one station.
// The keys are job slugs; the values are station ids from eleganceTechHub's workplace stations.
export const ELEGANCE_JOB_WORKSTATIONS: Readonly<Record<string, string>> = {
  web_developer: "worktable",
  junior_developer: "worktable",
  junior_frontend_developer: "worktable",
  graphic_designer: "screen",
  graphic_design_assistant: "screen",
  device_repair_assistant: "repair",
  tech_store_assistant: "checkout",
  tech_support_assistant: "equipment",
  computer_assistant: "equipment",
  junior_software_support: "equipment",
  computer_instructor: "training",
};

/** The station a job's shift is performed at, or null if the job has no workstation here. */
export function workstationForJob(jobSlug: string): string | null {
  return ELEGANCE_JOB_WORKSTATIONS[jobSlug] ?? null;
}
