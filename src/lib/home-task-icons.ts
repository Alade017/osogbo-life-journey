import type { LifeActionId } from "@/lib/life-simulation";

/** Icon for each home activity, shown on task cards and on the running-activity ring. */
export const TASK_ICONS: Partial<Record<LifeActionId, string>> = {
  sleep: "🛏️",
  relax_sofa: "🛋️",
  cook: "🍳",
  shower: "🚿",
  toilet: "🚽",
  study_computer: "💻",
  watch_tv: "📺",
  tend_plant: "🪴",
};
