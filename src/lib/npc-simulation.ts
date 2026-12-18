import type { GameTime } from "@/lib/game-time";

export type NpcTrait = "warm" | "reserved" | "ambitious" | "playful" | "thoughtful" | "creative";
export type NpcDefinition = {
  id: string;
  name: string;
  role: string;
  occupation: string;
  personality: NpcTrait;
  homeSlug: string;
  workSlug: string;
  interests: string[];
  topics: string[];
  routine: {
    start: number;
    end: number;
    destination: "work" | "home" | "market" | "park";
    activity: string;
    weekdays?: readonly number[];
  }[];
};
export type NpcActivity = {
  destinationSlug: string;
  destination: "work" | "home" | "market" | "park";
  label: string;
  available: boolean;
};
export type Relationship = {
  friendship: number;
  romance: number;
  trust: number;
  conflict: number;
  meetings: number;
  lastInteractionDay: number | null;
  lastInteractionText: string | null;
};
export type SocialAction =
  | "greet"
  | "work"
  | "events"
  | "interests"
  | "joke"
  | "compliment"
  | "help"
  | "invite"
  | "romance"
  | "end";

export const NPC_CATALOG: NpcDefinition[] = [
  {
    id: "npc-adeola",
    name: "Adeola Akinyemi",
    role: "Market trader",
    occupation: "Sells fresh produce at Aiyegbaju Market",
    personality: "warm",
    homeSlug: "residential",
    workSlug: "aiyegbaju-market",
    interests: ["cooking", "family", "market stories"],
    topics: ["The best pepper stalls", "Sunday cooking", "A busy market morning"],
    routine: [
      { start: 7, end: 16, destination: "work", activity: "selling produce" },
      { start: 16, end: 18, destination: "market", activity: "picking up groceries" },
      { start: 18, end: 24, destination: "home", activity: "resting at home" },
      { start: 0, end: 7, destination: "home", activity: "sleeping" },
    ],
  },
  {
    id: "npc-tunde",
    name: "Tunde Bakare",
    role: "Apprentice mechanic",
    occupation: "Learning vehicle repairs",
    personality: "playful",
    homeSlug: "residential",
    workSlug: "old-garage",
    interests: ["football", "engines", "music"],
    topics: ["Weekend football", "A tricky engine repair", "New music in town"],
    routine: [
      { start: 8, end: 17, destination: "work", activity: "working on repairs" },
      { start: 17, end: 20, destination: "park", activity: "meeting friends" },
      { start: 20, end: 24, destination: "home", activity: "winding down" },
      { start: 0, end: 8, destination: "home", activity: "sleeping" },
    ],
  },
  {
    id: "npc-morenike",
    name: "Morenike Bello",
    role: "Community teacher",
    occupation: "Teaches at a local school",
    personality: "thoughtful",
    homeSlug: "residential",
    workSlug: "uniosun-main-campus",
    interests: ["books", "young people", "local history"],
    topics: ["A book worth reading", "School life", "Osogbo history"],
    routine: [
      { start: 7, end: 15, destination: "work", activity: "teaching a class" },
      { start: 15, end: 17, destination: "market", activity: "running errands" },
      { start: 17, end: 21, destination: "park", activity: "taking an evening walk" },
      { start: 21, end: 24, destination: "home", activity: "preparing lessons" },
      { start: 0, end: 7, destination: "home", activity: "sleeping" },
    ],
  },
  {
    id: "npc-kunle",
    name: "Kunle Adesina",
    role: "Café owner",
    occupation: "Runs a small neighbourhood café",
    personality: "ambitious",
    homeSlug: "residential",
    workSlug: "osun-mall",
    interests: ["business", "football", "hospitality"],
    topics: ["Growing a small business", "The café regulars", "A big match coming up"],
    routine: [
      { start: 6, end: 15, destination: "work", activity: "opening the café" },
      { start: 15, end: 17, destination: "market", activity: "buying supplies" },
      { start: 17, end: 19, destination: "park", activity: "catching up with friends" },
      { start: 19, end: 24, destination: "home", activity: "reviewing the day" },
      { start: 0, end: 6, destination: "home", activity: "sleeping" },
    ],
  },
  {
    id: "npc-bisola",
    name: "Bisola Ogunleye",
    role: "Local artist",
    occupation: "Creates murals and community art",
    personality: "creative",
    homeSlug: "residential",
    workSlug: "mandela-freedom-park",
    interests: ["art", "music", "culture"],
    topics: ["A new mural idea", "Osogbo's creative scene", "Favourite colours"],
    routine: [
      { start: 9, end: 14, destination: "work", activity: "working on a mural" },
      { start: 14, end: 16, destination: "market", activity: "finding art supplies" },
      { start: 16, end: 19, destination: "park", activity: "sketching outdoors" },
      { start: 19, end: 24, destination: "home", activity: "making art at home" },
      { start: 0, end: 9, destination: "home", activity: "resting" },
    ],
  },
  {
    id: "npc-sade",
    name: "Sade Oladipo",
    role: "Court records clerk",
    occupation: "Helps visitors find the right public counter",
    personality: "thoughtful",
    homeSlug: "residential",
    workSlug: "osogbo-high-court",
    interests: ["public service", "local history", "reading"],
    topics: ["How court records are organized", "Public service careers", "A quiet afternoon book"],
    routine: [
      { start: 8, end: 16, destination: "work", activity: "organizing fictional court records" },
      { start: 16, end: 18, destination: "market", activity: "running errands" },
      { start: 18, end: 24, destination: "home", activity: "unwinding after work" },
      { start: 0, end: 8, destination: "home", activity: "sleeping" },
    ],
  },
];

export function npcActivityAt(
  npc: NpcDefinition,
  time: GameTime,
  locationBySlug: (slug: string) => string | null,
  weather: "sunny" | "cloudy" | "rainy" | "heavy-rain" = "sunny",
): NpcActivity {
  const matchesTime = (entry: NpcDefinition["routine"][number]) =>
    time.hour >= entry.start && time.hour < entry.end;
  const routine =
    npc.routine.find((entry) => entry.weekdays?.includes(time.weekday) && matchesTime(entry)) ??
    npc.routine.find((entry) => !entry.weekdays && matchesTime(entry));
  const kind = routine?.destination ?? "home";
  const weatherFallback = (weather === "rainy" || weather === "heavy-rain") && kind === "park";
  const requested =
    kind === "work"
      ? npc.workSlug
      : kind === "market"
        ? "oja-oba"
        : kind === "park"
          ? "cultural-district"
          : npc.homeSlug;
  const missing = !weatherFallback && !locationBySlug(requested);
  const destinationSlug = weatherFallback || missing ? npc.homeSlug : requested;
  return {
    destinationSlug,
    destination: weatherFallback || missing ? "home" : kind,
    label: weatherFallback
      ? "staying indoors during the rain"
      : missing
        ? "resting at home"
        : (routine?.activity ?? "taking a quiet break"),
    available: !!locationBySlug(destinationSlug) && time.hour >= 7 && time.hour < 22,
  };
}

export function relationshipTier(value: Relationship): string {
  if (value.conflict >= 55) return "Strained";
  if (value.friendship >= 75 && value.trust >= 60) return "Close friend";
  if (value.friendship >= 40) return "Friend";
  if (value.meetings > 0) return "Acquaintance";
  return "New face";
}

export function interactionOutcome(
  action: SocialAction,
  npc: NpcDefinition,
  value: Relationship,
): { accepted: boolean; changes: Partial<Relationship>; message: string } {
  if (action === "end") return { accepted: true, changes: {}, message: "You say goodbye for now." };
  if (
    action === "romance" &&
    (value.meetings < 4 || value.friendship < 55 || value.trust < 40 || value.conflict >= 30)
  )
    return {
      accepted: false,
      changes: { conflict: 1 },
      message: "It feels too soon for that. Keep building trust and friendship first.",
    };
  if (action === "invite" && (value.friendship < 40 || value.trust < 25 || value.conflict >= 50))
    return {
      accepted: false,
      changes: { conflict: 1 },
      message: "You need a stronger friendship before inviting them along.",
    };
  if (value.conflict >= 70 && action !== "greet")
    return {
      accepted: false,
      changes: { conflict: 1 },
      message: `${npc.name} needs some space right now.`,
    };
  const shy = npc.personality === "reserved";
  if (shy && ["joke", "compliment", "romance"].includes(action) && value.friendship < 25)
    return {
      accepted: false,
      changes: { conflict: 1 },
      message: `${npc.name} seems uncomfortable. A simple greeting may work better.`,
    };
  const changes: Partial<Relationship> = { meetings: 1, lastInteractionText: actionLabel(action) };
  if (action === "greet") {
    changes.friendship = 2;
    changes.trust = 1;
  }
  if (action === "work") {
    changes.friendship = 3;
    changes.trust = 2;
  }
  if (action === "events") {
    changes.friendship = 3;
    changes.trust = 1;
  }
  if (action === "interests") {
    changes.friendship = npc.personality === "thoughtful" || npc.personality === "creative" ? 6 : 4;
    changes.trust = 2;
  }
  if (action === "joke") {
    changes.friendship = npc.personality === "playful" || npc.personality === "warm" ? 6 : 2;
    changes.trust = 1;
  }
  if (action === "compliment") {
    changes.friendship = 3;
    changes.trust = 2;
  }
  if (action === "help") {
    changes.friendship = 5;
    changes.trust = 7;
  }
  if (action === "invite") {
    changes.friendship = 3;
    changes.trust = 2;
  }
  if (action === "romance") {
    changes.romance = 3;
    changes.trust = 2;
  }
  return {
    accepted: true,
    changes,
    message:
      action === "interests"
        ? `You and ${npc.name} found something to talk about.`
        : `You ${actionLabel(action).toLowerCase()} with ${npc.name}.`,
  };
}

export function actionLabel(action: SocialAction) {
  return {
    greet: "Shared a greeting",
    work: "Talked about work",
    events: "Discussed local events",
    interests: "Shared interests",
    joke: "Shared a joke",
    compliment: "Offered a compliment",
    help: "Offered help",
    invite: "Made an invitation",
    romance: "Shared a romantic moment",
    end: "Said goodbye",
  }[action];
}

export function socialActionsFor(value: Relationship, available: boolean): SocialAction[] {
  if (!available) return [];
  if (value.conflict >= 70) return ["greet", "end"];
  const actions: SocialAction[] = [
    "greet",
    "work",
    "events",
    "interests",
    "joke",
    "compliment",
    "help",
  ];
  if (value.meetings >= 4 && value.friendship >= 55 && value.trust >= 40 && value.conflict < 30)
    actions.push("romance");
  if (value.friendship >= 40 && value.trust >= 25 && value.conflict < 50) actions.push("invite");
  actions.push("end");
  return actions;
}

/** Use persisted identity and schedule when available; the catalog supplies presentation metadata. */
export function npcFromSavedDefinition(
  base: NpcDefinition,
  saved: {
    name: string;
    role: string;
    personality: string;
    home_location_id: string | null;
    work_location_id: string | null;
    routine: unknown;
  },
  slugForId: (id: string) => string | undefined,
): NpcDefinition {
  const routine: NpcDefinition["routine"] = [];
  if (Array.isArray(saved.routine)) {
    for (const entry of saved.routine) {
      if (!entry || typeof entry !== "object") continue;
      const { start, end, place, activity, weekdays } = entry;
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end > 24 ||
        start >= end ||
        !["work", "home", "market", "park"].includes(place) ||
        typeof activity !== "string"
      )
        continue;
      if (
        weekdays !== undefined &&
        (!Array.isArray(weekdays) ||
          weekdays.length === 0 ||
          !weekdays.every(
            (day: unknown) =>
              typeof day === "number" && Number.isInteger(day) && day >= 0 && day <= 6,
          ))
      )
        continue;
      routine.push({
        start,
        end,
        destination: place,
        activity,
        ...(weekdays === undefined ? {} : { weekdays }),
      });
    }
  }
  const traits: readonly string[] = [
    "warm",
    "reserved",
    "ambitious",
    "playful",
    "thoughtful",
    "creative",
  ];
  return {
    ...base,
    name: saved.name,
    role: saved.role,
    personality: traits.includes(saved.personality)
      ? (saved.personality as NpcTrait)
      : base.personality,
    homeSlug: (saved.home_location_id && slugForId(saved.home_location_id)) || "",
    workSlug: (saved.work_location_id && slugForId(saved.work_location_id)) || "",
    routine,
  };
}
