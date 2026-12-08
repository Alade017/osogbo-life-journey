/** The player item-use contract stores signed stat changes and a time cost.
 * NPC hunger is satisfaction, so the player hunger delta must be inverted.
 * Thirst has no NPC counterpart; do not invent a conversion to hunger.
 */
export type PopulationMealEffect = Readonly<{ hungerRestore: number; durationMinutes: number }>;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export function populationMealEffect(effects: unknown): PopulationMealEffect | null {
  if (!object(effects)) return null;
  const statChanges = effects["stat_changes"];
  if (!object(statChanges)) return null;
  const duration = effects["time_minutes"];
  const hunger = statChanges["hunger"];
  if (
    typeof duration !== "number" ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 60 ||
    typeof hunger !== "number" ||
    !Number.isInteger(hunger) ||
    hunger >= 0 ||
    hunger < -100
  )
    return null;
  // Mirror the existing item-use validation, even for effects the NPC does not apply.
  if (
    Object.entries(statChanges).some(
      ([key, value]) =>
        !["health", "energy", "hunger", "thirst"].includes(key) ||
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < -100 ||
        value > 100,
    )
  )
    return null;
  return { hungerRestore: -hunger, durationMinutes: duration };
}
