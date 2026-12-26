import type { GameTime } from "@/lib/game-time";
import { populationSeed, type PopulationIdentity } from "./npc-population";
import type { NpcTrait } from "@/lib/npc-simulation";

export type PopulationSocialAction =
  "greet" | "work" | "interests" | "joke" | "compliment" | "apologize" | "invite";
export type SocialProfile = Readonly<{ personality: NpcTrait; interests: readonly string[] }>;
export type SocialMemory = Readonly<{
  action: PopulationSocialAction;
  minute: number;
  accepted: boolean;
}>;
export type PopulationRelationship = Readonly<{
  friendship: number;
  trust: number;
  familiarity: number;
  respect: number;
  conflict: number;
  encounters: number;
  lastInteractionMinute: number | null;
  memories: readonly SocialMemory[];
}>;
export type PopulationSocialContext = Readonly<{
  sameScene: boolean;
  nearby: boolean;
  available: boolean;
  moving: boolean;
}>;
const TRAITS: readonly NpcTrait[] = [
  "warm",
  "reserved",
  "ambitious",
  "playful",
  "thoughtful",
  "creative",
];
const INTERESTS = [
  "football",
  "music",
  "local food",
  "art",
  "books",
  "technology",
  "community events",
  "gardening",
] as const;
const COOLDOWN_MINUTES = 5;
const MEMORY_LIMIT = 12;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const minute = (time: GameTime) => (time.day - 1) * 1440 + time.hour * 60 + time.minute;

export function populationSocialProfile(npc: PopulationIdentity): SocialProfile {
  const seed = populationSeed(npc.id + ":interests");
  const first = seed % INTERESTS.length;
  const second =
    (first + 1 + (Math.floor(seed / INTERESTS.length) % (INTERESTS.length - 1))) % INTERESTS.length;
  return {
    personality: TRAITS[populationSeed(npc.id + ":personality") % TRAITS.length]!,
    interests: [INTERESTS[first]!, INTERESTS[second]!],
  };
}

export function initialPopulationRelationship(): PopulationRelationship {
  return {
    friendship: 0,
    trust: 0,
    familiarity: 0,
    respect: 0,
    conflict: 0,
    encounters: 0,
    lastInteractionMinute: null,
    memories: [],
  };
}

export function populationRelationshipTier(value: PopulationRelationship): string {
  if (value.conflict >= 55) return "Strained";
  if (value.friendship >= 75 && value.trust >= 60) return "Close friend";
  if (value.friendship >= 40 && value.trust >= 25) return "Friend";
  if (value.encounters > 0) return "Acquaintance";
  return "Stranger";
}

function unavailable(
  npc: PopulationIdentity,
  relationship: PopulationRelationship,
  time: GameTime,
  context: PopulationSocialContext,
): string | null {
  if (npc.source !== "generated") return "Use the existing authored NPC interaction system.";
  if (!context.sameScene || !context.nearby) return "Move closer to talk.";
  if (!context.available || context.moving) return "They are busy right now.";
  if (
    relationship.lastInteractionMinute !== null &&
    minute(time) - relationship.lastInteractionMinute < COOLDOWN_MINUTES
  )
    return "Give them a moment before talking again.";
  return null;
}

export function populationSocialActions(
  npc: PopulationIdentity,
  relationship: PopulationRelationship,
  time: GameTime,
  context: PopulationSocialContext,
): readonly PopulationSocialAction[] {
  if (unavailable(npc, relationship, time, context)) return [];
  if (relationship.conflict >= 55) return ["greet", "apologize"];
  const actions: PopulationSocialAction[] = ["greet", "work", "interests", "joke", "compliment"];
  if (relationship.conflict > 0) actions.push("apologize");
  if (relationship.friendship >= 40 && relationship.trust >= 25 && relationship.conflict < 30)
    actions.push("invite");
  return actions;
}

export function applyPopulationSocialAction(args: {
  npc: PopulationIdentity;
  relationship: PopulationRelationship;
  action: PopulationSocialAction;
  time: GameTime;
  context: PopulationSocialContext;
}): Readonly<{ accepted: boolean; relationship: PopulationRelationship; message: string }> {
  const { npc, relationship, action, time, context } = args;
  const blocked = unavailable(npc, relationship, time, context);
  if (blocked) return { accepted: false, relationship, message: blocked };
  if (!populationSocialActions(npc, relationship, time, context).includes(action)) {
    return { accepted: false, relationship, message: "This conversation option is not available." };
  }
  const profile = populationSocialProfile(npc);
  const hesitant =
    profile.personality === "reserved" &&
    relationship.familiarity < 20 &&
    (action === "joke" || action === "compliment");
  const changes: Record<PopulationSocialAction, readonly [number, number, number, number, number]> =
    {
      greet: [2, 1, 4, 1, 0],
      work: [2, 2, 3, 3, 0],
      interests: [4, 2, 4, 1, 0],
      joke: [profile.personality === "playful" ? 5 : 3, 1, 3, 0, 0],
      compliment: [3, 1, 2, 2, 0],
      apologize: [1, 2, 1, 2, -12],
      invite: [2, 1, 2, 1, 0],
    };
  const [friendship, trust, familiarity, respect, conflict] = hesitant
    ? [0, 0, 1, 0, 5]
    : changes[action];
  const now = minute(time);
  const next: PopulationRelationship = {
    friendship: clamp(relationship.friendship + friendship),
    trust: clamp(relationship.trust + trust),
    familiarity: clamp(relationship.familiarity + familiarity),
    respect: clamp(relationship.respect + respect),
    conflict: clamp(relationship.conflict + conflict),
    encounters: relationship.encounters + 1,
    lastInteractionMinute: now,
    memories: [...relationship.memories, { action, minute: now, accepted: !hesitant }].slice(
      -MEMORY_LIMIT,
    ),
  };
  const replies: Record<PopulationSocialAction, string> = {
    greet: relationship.encounters ? "Good to see you again." : "Hello, nice to meet you.",
    work: `My role is ${npc.role.toLowerCase()}.`,
    interests: `I enjoy ${profile.interests.join(" and ")}.`,
    joke: "That made me smile.",
    compliment: "Thank you, I appreciate that.",
    apologize: "Thank you for saying that.",
    invite: "I'd be happy to discuss meeting up sometime.",
  };
  return {
    accepted: !hesitant,
    relationship: next,
    message: hesitant ? "I'd prefer to get to know you first." : replies[action],
  };
}
