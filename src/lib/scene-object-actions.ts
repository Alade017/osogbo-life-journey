import type { VenueFixtureKind } from "@/lib/location-venue-designs";

/**
 * Actions a player can take on a scene object. Frontend-only for now: nothing here writes to
 * the database. Receipts are local messages until each service is connected.
 */
export type SceneAction = {
  id: string;
  label: string;
  description: string;
};

export const SIT_DOWN: SceneAction = {
  id: "sit-down",
  label: "Sit down",
  description: "Take this seat.",
};

export const STAND_UP: SceneAction = {
  id: "stand-up",
  label: "Stand up",
  description: "Get up from the seat.",
};

const QUEUE: SceneAction = {
  id: "check-queue",
  label: "Check the queue",
  description: "See where you are in the queue.",
};

const CLEAR_TABLE: SceneAction = {
  id: "clear-table",
  label: "Clear table",
  description: "Clear the table once you have eaten.",
};

const HOSPITAL_RECEPTION: readonly SceneAction[] = [
  { id: "register", label: "Register", description: "Register as a patient at the front desk." },
  { id: "check-in", label: "Check in", description: "Check in for your appointment." },
  QUEUE,
];

/** Reception counters, by venue. A counter outside this list offers nothing. */
const RECEPTION_ACTIONS: Record<string, readonly SceneAction[]> = {
  "community-clinic": HOSPITAL_RECEPTION,
  "state-hospital": HOSPITAL_RECEPTION,
  "ataoja-police-station": [
    { id: "report", label: "Report an incident", description: "Report a crime or a lost item." },
    { id: "case-status", label: "Check a case", description: "Ask about an open case." },
  ],
  "civic-court": [
    { id: "file-case", label: "File a case", description: "Start a new case at the registry." },
    { id: "case-status", label: "Check a case", description: "Ask about an open case." },
    {
      id: "hearing",
      label: "Ask about a hearing",
      description: "Find out when your next hearing is.",
    },
  ],
  "riverside-food-court": [
    { id: "order-meal", label: "Order a meal", description: "Order from this counter." },
    { id: "ask-menu", label: "Ask about the menu", description: "See what this counter serves." },
  ],
};

/** Objects that seat the player, by venue. Seats and benches are seats in every venue. */
const SEAT_FIXTURES: Record<string, readonly string[]> = {
  "riverside-food-court": ["communal", "terrace"],
};

/** Extra actions for specific objects, by venue and object id. */
const FIXTURE_ACTIONS: Record<string, Record<string, readonly SceneAction[]>> = {
  "community-clinic": {
    "clinic-seats": [QUEUE],
    "clinic-care": [
      {
        id: "describe-symptoms",
        label: "Describe symptoms",
        description: "Tell the staff how you feel.",
      },
      { id: "ask-test", label: "Ask for a test", description: "Ask about a test or check-up." },
    ],
  },
  "riverside-food-court": {
    communal: [CLEAR_TABLE],
    terrace: [CLEAR_TABLE],
  },
  "elegance-tech-hub": {
    "tech-screen": [
      { id: "watch-demo", label: "Watch a demo", description: "Watch the presentation." },
    ],
    "tech-shelf": [
      { id: "check-equipment", label: "Check equipment", description: "See what is on the shelf." },
    ],
  },
};

/** Receipts shown after an action. Services without a connection say so plainly. */
const RECEIPTS: Record<string, string> = {
  "sit-down": "You sit down.",
  "stand-up": "You stand up.",
  register: "Registration form completed at the front desk.",
  "check-in": "You are checked in.",
  "check-queue": "Your place in the queue shows in your visit panel.",
  report: "Your report is written up at the desk.",
  "file-case": "Case filing is not connected yet.",
  "case-status": "Case records are not connected yet.",
  hearing: "Hearing dates are not connected yet.",
  "order-meal": "Your order is noted. Payment is not connected yet.",
  "ask-menu": "The counter shows what is available today.",
  "clear-table": "Table cleared.",
  "describe-symptoms": "Symptoms noted. Visit notes are not connected yet.",
  "ask-test": "Tests are booked at reception. Booking is not connected yet.",
  "watch-demo": "Courses are in the education app, not connected here yet.",
  "check-equipment": "The equipment list is not connected yet.",
};

const SEAT_KINDS: ReadonlySet<VenueFixtureKind> = new Set(["seat", "bench"]);
const RECEPTION_KIND: VenueFixtureKind = "counter";

/** Whether this object seats the player: a seat or bench, or a listed table in its venue. */
export function isSeatFixture(
  venueSlug: string,
  fixtureId: string,
  kind: VenueFixtureKind,
): boolean {
  return SEAT_KINDS.has(kind) || (SEAT_FIXTURES[venueSlug]?.includes(fixtureId) ?? false);
}

/**
 * Actions for a tapped object. A seat offers Sit down, or Stand up while the player is seated.
 * A reception counter offers its venue's services. Objects with extra actions list them after
 * the base action. Anything else offers nothing.
 */
export function sceneObjectActions(input: {
  venueSlug: string;
  fixtureId: string;
  kind: VenueFixtureKind;
  seated: boolean;
}): readonly SceneAction[] {
  const base: readonly SceneAction[] = isSeatFixture(input.venueSlug, input.fixtureId, input.kind)
    ? [input.seated ? STAND_UP : SIT_DOWN]
    : input.kind === RECEPTION_KIND
      ? (RECEPTION_ACTIONS[input.venueSlug] ?? [])
      : [];
  const extras = FIXTURE_ACTIONS[input.venueSlug]?.[input.fixtureId] ?? [];
  return extras.length ? [...base, ...extras] : base;
}

/** The local receipt for an action, or an empty string when the action has none. */
export function sceneActionReceipt(actionId: string): string {
  return RECEIPTS[actionId] ?? "";
}

const SHEET_SUBTITLES: Partial<Record<VenueFixtureKind, string>> = {
  seat: "Waiting seat",
  bench: "Waiting seat",
  counter: "Reception desk",
  table: "Table",
  screen: "Display",
  display: "Display",
  shelf: "Shelf",
};

/** The short line under an object's name in its action sheet. */
export function sceneSheetSubtitle(kind: VenueFixtureKind): string {
  return SHEET_SUBTITLES[kind] ?? "Object";
}
