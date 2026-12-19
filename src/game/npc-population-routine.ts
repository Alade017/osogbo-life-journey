import type { GameTime } from "@/lib/game-time";
import { populationSeed, type PopulationIdentity } from "./npc-population";

export type RoutineActivity =
  "sleep" | "prepare" | "commute" | "work" | "study" | "eat" | "shop" | "recreation" | "rest";
export type RoutinePlace = "home" | "street" | "workplace" | "campus" | "market" | "park";
export type RoutineBlock = Readonly<{
  start: number;
  end: number;
  activity: RoutineActivity;
  place: RoutinePlace;
}>;
type Transition = readonly [number, RoutineActivity, RoutinePlace];

function day(transitions: readonly Transition[]): readonly RoutineBlock[] {
  return Object.freeze(
    transitions.map(([start, activity, place], index) =>
      Object.freeze({ start, end: transitions[index + 1]?.[0] ?? 1440, activity, place }),
    ),
  );
}

const resident = day([
  [0, "sleep", "home"],
  [360, "prepare", "home"],
  [480, "shop", "market"],
  [720, "eat", "home"],
  [780, "recreation", "park"],
  [1080, "rest", "home"],
  [1320, "sleep", "home"],
]);
function employedWorkerDay(npc: PopulationIdentity): readonly RoutineBlock[] | undefined {
  const employment = npc.employment;
  if (!employment) return undefined;
  const start = employment.shiftStartHour * 60;
  const end = start + employment.durationMinutes;
  const shiftWindowEnd = employment.shiftEndHour * 60;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 ||
      employment.shiftEndHour <= employment.shiftStartHour ||
      start >= shiftWindowEnd || end <= start || end > 1440) return undefined;

  const transitions: Transition[] = [
    [0, "sleep", "home"],
    [Math.max(0, start - 90), "prepare", "home"],
    [Math.max(0, start - 30), "commute", "street"],
    [start, "work", "workplace"],
  ];
  if (end < 1440) transitions.push([end, "commute", "street"]);
  if (end + 30 < 1320) transitions.push([end + 30, "rest", "home"]);
  if (end < 1320) transitions.push([1320, "sleep", "home"]);
  const ordered = transitions
    .sort((a, b) => a[0] - b[0])
    .filter((transition, index, values) => index === 0 || transition[0] > values[index - 1]![0]);
  return day(ordered);
}

const worker = day([
  [0, "sleep", "home"],
  [360, "prepare", "home"],
  [450, "commute", "street"],
  [480, "work", "workplace"],
  [720, "eat", "workplace"],
  [780, "work", "workplace"],
  [1020, "commute", "street"],
  [1080, "shop", "market"],
  [1140, "rest", "home"],
  [1320, "sleep", "home"],
]);
const student = day([
  [0, "sleep", "home"],
  [360, "prepare", "home"],
  [450, "commute", "street"],
  [480, "study", "campus"],
  [720, "eat", "campus"],
  [780, "study", "campus"],
  [960, "commute", "street"],
  [1020, "recreation", "park"],
  [1140, "rest", "home"],
  [1320, "sleep", "home"],
]);
const transport = day([
  [0, "sleep", "home"],
  [300, "prepare", "home"],
  [330, "commute", "street"],
  [360, "work", "workplace"],
  [840, "eat", "workplace"],
  [900, "work", "workplace"],
  [1200, "commute", "street"],
  [1260, "rest", "home"],
  [1380, "sleep", "home"],
]);
const publicService = day([
  [0, "sleep", "home"],
  [360, "prepare", "home"],
  [450, "commute", "street"],
  [480, "work", "workplace"],
  [720, "eat", "workplace"],
  [780, "work", "workplace"],
  [960, "commute", "street"],
  [1020, "shop", "market"],
  [1140, "rest", "home"],
  [1320, "sleep", "home"],
]);
const weekend = day([
  [0, "sleep", "home"],
  [420, "prepare", "home"],
  [540, "shop", "market"],
  [720, "eat", "home"],
  [840, "recreation", "park"],
  [1140, "rest", "home"],
  [1380, "sleep", "home"],
]);

/** Generated NPCs only. Authored social and service characters retain their original behavior. */
export function populationRoutine(
  npc: PopulationIdentity,
  weekday: number,
): readonly RoutineBlock[] | undefined {
  if (npc.source !== "generated") return undefined;
  if (
    weekday >= 5 &&
    npc.category !== "transport" &&
    !(npc.role === "Shop assistant" && weekday === 5)
  )
    return weekend;
  const employmentRoutine = employedWorkerDay(npc);
  if (employmentRoutine) return employmentRoutine;
  switch (npc.category) {
    case "worker":
      return worker;
    case "student":
      return student;
    case "transport":
      return transport;
    case "public-service":
      return publicService;
    default:
      return resident;
  }
}

export function populationActivityAt(
  npc: PopulationIdentity,
  time: GameTime,
): RoutineBlock | undefined {
  const minute = time.hour * 60 + time.minute;
  // Small stable offset spreads departures without introducing random changes on reload.
  const offset = npc.employment ? 0 : populationRoutineOffset(npc);
  const localMinute = Math.max(0, Math.min(1439, minute + offset));
  return populationRoutine(npc, time.weekday)?.find(
    (block) => localMinute >= block.start && localMinute < block.end,
  );
}

/** Until travel integration, only local street activities may use a residential outdoor actor. */
export function populationVisibleAtHome(npc: PopulationIdentity, time: GameTime): boolean {
  const activity = populationActivityAt(npc, time);
  return activity?.place === "street";
}

/** Share the same schedule offset with execution timing. */
export function populationRoutineOffset(npc: PopulationIdentity): number {
  return npc.employment ? 0 : (populationSeed(npc.id + ":routine") % 21) - 10;
}
