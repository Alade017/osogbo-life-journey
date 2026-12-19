import type { WorldRenderQuality } from "@/components/3d/render-quality";
import type { NpcPoint } from "./neighborhood-npc-layout";

/** Provisional caps, not measured device performance claims. Story NPCs are never removed. */
export const POPULATION_RENDER_BUDGET = {
  performance: { ambient: 5, detailedAmbient: 0, poseHz: 10 },
  standard: { ambient: 8, detailedAmbient: 0, poseHz: 15 },
} as const satisfies Record<
  WorldRenderQuality,
  { ambient: number; detailedAmbient: number; poseHz: number }
>;

export type PopulationRenderCandidate = Readonly<{ id: string; position: NpcPoint }>;
/** Stable selection with a retention margin to avoid swapping actors on every small movement.
 * Coordinates and margin must use the same scene units. No offscreen state mutation.
 */
export function selectPopulationRenderIds(
  candidates: readonly PopulationRenderCandidate[],
  focus: NpcPoint | null,
  quality: WorldRenderQuality,
  previous: ReadonlySet<string> = new Set(),
  retentionMargin = 1,
  priorityIds: readonly string[] = [],
): string[] {
  const seen = new Set<string>();
  const valid = candidates.filter((candidate) => {
    if (
      seen.has(candidate.id) ||
      ![candidate.position.x, candidate.position.y].every(Number.isFinite)
    )
      return false;
    seen.add(candidate.id);
    return true;
  });
  const byId = new Map(valid.map((candidate) => [candidate.id, candidate]));
  const limit = POPULATION_RENDER_BUDGET[quality].ambient;
  const priority = [...new Set(priorityIds)]
    .filter((id) => byId.has(id))
    .slice(0, limit);
  const selected = new Set(priority);
  const nearby = valid
    .filter((candidate) => !selected.has(candidate.id))
    .map((candidate) => ({
      id: candidate.id,
      score:
        (focus ? Math.hypot(candidate.position.x - focus.x, candidate.position.y - focus.y) : 0) -
        (previous.has(candidate.id) ? Math.max(0, retentionMargin) : 0),
    }))
    .sort((a, b) => a.score - b.score || a.id.localeCompare(b.id))
    .slice(0, limit - priority.length)
    .map((candidate) => candidate.id);
  return [...priority, ...nearby];
}
