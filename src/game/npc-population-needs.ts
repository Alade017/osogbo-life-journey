import type { GameTime } from "@/lib/game-time";
import { populationSeed, type PopulationIdentity } from "./npc-population";
import {
  populationActivityAt,
  type RoutineActivity,
  type RoutinePlace,
} from "./npc-population-routine";

export type Need = "health" | "hunger" | "energy" | "hygiene" | "social" | "mood" | "bladder";
export type NpcNeeds = Readonly<Record<Need, number>>;
export type NpcActivityIntent = RoutineActivity | "medical-care" | "wash" | "toilet" | "socialize";
export type NpcIntentPlace = RoutinePlace | "clinic" | "restroom";
export type NpcDecision = Readonly<{
  activity: NpcActivityIntent;
  place: NpcIntentPlace;
  reason: Need | "schedule";
  startedAt: number;
}>;

const NEEDS = ["health", "hunger", "energy", "hygiene", "social", "mood", "bladder"] as const;
const MAX_STEP_MINUTES = 15;
const MIN_OVERRIDE_MINUTES = 15;
const clamp = (value: number) => Math.max(0, Math.min(100, value));
const gameMinute = (time: GameTime) => (time.day - 1) * 1440 + time.hour * 60 + time.minute;

/** All values represent satisfaction: high hunger means well fed, high bladder means comfortable. */
export function initialNpcNeeds(npc: PopulationIdentity): NpcNeeds {
  const value = (need: Need) => 65 + (populationSeed(npc.id + ":need:" + need) % 31);
  return Object.freeze({
    health: 90 + (populationSeed(npc.id + ":health") % 11),
    hunger: value("hunger"),
    energy: value("energy"),
    hygiene: value("hygiene"),
    social: value("social"),
    mood: value("mood"),
    bladder: value("bladder"),
  });
}

const DECAY: Record<Need, number> = {
  health: 0,
  hunger: 5,
  energy: 4,
  hygiene: 2.5,
  social: 2,
  mood: 1,
  bladder: 6,
};
const RECOVERY: Partial<Record<NpcActivityIntent, Partial<Record<Need, number>>>> = {
  sleep: { energy: 18, mood: 4 },
  // Hunger is recovered atomically by the verified meal-consumption observer.
  eat: { mood: 6 },
  rest: { energy: 10, mood: 5 },
  wash: { hygiene: 160 },
  toilet: { bladder: 240 },
  socialize: { social: 70, mood: 15 },
  recreation: { social: 12, mood: 16 },
  "medical-care": { health: 30 },
};

/** Pure bounded integration. Recovery applies only to an activity actually being performed. */
export function advanceNpcNeeds(
  needs: NpcNeeds,
  activity: NpcActivityIntent | null,
  elapsedMinutes: number,
): NpcNeeds {
  if (!Number.isFinite(elapsedMinutes) || elapsedMinutes <= 0) return needs;
  const hours = Math.min(elapsedMinutes, MAX_STEP_MINUTES) / 60;
  const recovery = activity ? RECOVERY[activity] : undefined;
  const next = { ...needs };
  for (const need of NEEDS) {
    const decay = activity === "sleep" && need === "energy" ? 0 : DECAY[need];
    next[need] = clamp(needs[need] + ((recovery?.[need] ?? 0) - decay) * hours);
  }
  return Object.freeze(next);
}

type Rule = Readonly<{
  need: Need;
  enter: number;
  exit: number;
  activity: NpcActivityIntent;
  place: NpcIntentPlace;
}>;
/** Ordered priority; separate enter/exit thresholds prevent oscillation. */
const RULES: readonly Rule[] = [
  { need: "health", enter: 20, exit: 65, activity: "medical-care", place: "clinic" },
  { need: "bladder", enter: 15, exit: 85, activity: "toilet", place: "restroom" },
  { need: "hunger", enter: 20, exit: 80, activity: "eat", place: "home" },
  { need: "energy", enter: 15, exit: 65, activity: "rest", place: "home" },
  { need: "hygiene", enter: 20, exit: 80, activity: "wash", place: "home" },
  { need: "social", enter: 25, exit: 70, activity: "socialize", place: "park" },
  { need: "mood", enter: 20, exit: 65, activity: "recreation", place: "park" },
];

export function decideNpcActivity(
  npc: PopulationIdentity,
  needs: NpcNeeds,
  time: GameTime,
  previous?: NpcDecision,
): NpcDecision | undefined {
  const scheduled = populationActivityAt(npc, time);
  if (!scheduled) return undefined;
  const now = gameMinute(time);
  const currentIndex =
    previous && previous.reason !== "schedule"
      ? RULES.findIndex((rule) => rule.need === previous.reason)
      : -1;
  const urgentIndex = RULES.findIndex((rule) => needs[rule.need] <= rule.enter);
  const current = RULES[currentIndex];
  if (
    previous &&
    current &&
    previous.startedAt <= now &&
    (urgentIndex < 0 || urgentIndex >= currentIndex) &&
    (needs[current.need] < current.exit || now - previous.startedAt < MIN_OVERRIDE_MINUTES)
  ) {
    // If a daytime rest override continues into the scheduled sleep block,
    // request sleep instead. Keep its original start for hysteresis; changing
    // the activity invalidates any existing scene execution in the runtime.
    if (current.need === "energy" && previous.activity === "rest" &&
        scheduled.activity === "sleep") {
      return { ...previous, activity: "sleep" };
    }
    return previous;
  }
  const urgent = RULES[urgentIndex];
  if (urgent) {
    // Preserve the normal overnight sleep intention when exhaustion occurs
    // during a scheduled sleep block. Daytime exhaustion requests rest.
    const activity = urgent.need === "energy" && scheduled.activity === "sleep"
      ? "sleep" : urgent.activity;
    return { activity, place: urgent.place, reason: urgent.need, startedAt: now };
  }
  if (
    previous?.reason === "schedule" &&
    previous.activity === scheduled.activity &&
    previous.place === scheduled.place &&
    previous.startedAt <= now
  )
    return previous;
  return {
    activity: scheduled.activity,
    place: scheduled.place,
    reason: "schedule",
    startedAt: now,
  };
}

/** Pilot-only energy integration: reuse the normal decay rate, but preserve the
 * existing rest-exit reserve until a real rest adapter is available. This is a
 * rollout guard, not recovery: an already lower value is never increased.
 * Other needs remain untouched and no unsupported recovery is simulated.
 */
export function consumeVerifiedNpcWorkEnergy(
  needs: NpcNeeds,
  elapsedMinutes: number,
): NpcNeeds {
  const restRule = RULES.find((rule) => rule.need === "energy");
  if (!restRule || needs.energy <= restRule.exit) return needs;
  const energy = Math.max(
    restRule.exit,
    advanceNpcNeeds(needs, "work", elapsedMinutes).energy,
  );
  return energy === needs.energy ? needs : Object.freeze({ ...needs, energy });
}

/** Only energy is recovered by the verified residential pilot. Reuse the existing
 * per-activity rates and bounded integration, without simulating unrelated needs.
 */
export function recoverVerifiedNpcRestEnergy(needs: NpcNeeds, activity: "sleep" | "rest", elapsedMinutes: number): NpcNeeds {
  if (activity !== "sleep" && activity !== "rest") return needs;
  if (!Number.isFinite(needs.energy) || needs.energy < 0 || needs.energy > 100) return needs;
  const energy = advanceNpcNeeds(needs, activity, elapsedMinutes).energy;
  return energy === needs.energy ? needs : Object.freeze({ ...needs, energy });
}

/** Credit only verified social/mood effects, not unrelated passive needs. */
export function recoverVerifiedNpcSocialNeeds(needs:NpcNeeds, activity:"socialize"|"recreation", elapsedMinutes:number):NpcNeeds {
  if(activity!=="socialize"&&activity!=="recreation")return needs;
  if(![needs.social,needs.mood].every(v=>Number.isFinite(v)&&v>=0&&v<=100))return needs;
  const next=advanceNpcNeeds(needs,activity,elapsedMinutes);
  return next.social===needs.social&&next.mood===needs.mood?needs:Object.freeze({...needs,social:next.social,mood:next.mood});
}

/** Return the existing exit threshold, not a second independent recovery policy. */
export function populationNeedRecoveryTarget(need: Need): number | undefined {
  return RULES.find(rule => rule.need === need)?.exit;
}
