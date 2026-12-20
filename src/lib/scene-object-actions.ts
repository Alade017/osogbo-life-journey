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

const TRY_IT: SceneAction = { id: "try-it", label: "Try it out", description: "Try the device." };
const COMPARE_SPECS: SceneAction = {
  id: "compare-specs",
  label: "Compare specs",
  description: "Compare the specifications.",
};
const SALES_ASSISTANT: SceneAction = {
  id: "sales-assistant",
  label: "Ask a sales assistant",
  description: "Get help choosing a device.",
};
const COMPARE_MODELS: SceneAction = {
  id: "compare-models",
  label: "Compare two models",
  description: "Sit down and compare two models for 10 seconds.",
};
const BOOK_DEMO: SceneAction = {
  id: "book-demo",
  label: "Book a demo",
  description: "Book a demonstration.",
};
const ASK_REPAIR: SceneAction = {
  id: "ask-repair",
  label: "Ask about a repair",
  description: "Ask about fixing a device.",
};
const CHECK_RECEIPT: SceneAction = {
  id: "check-receipt",
  label: "Check a receipt",
  description: "Look up a past purchase.",
};
const PAY_DEVICE: SceneAction = {
  id: "pay-device",
  label: "Pay for a device",
  description: "Pay for the device you chose.",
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
  "cedar-bank": [
    { id: "bank-deposit", label: "Make a deposit", description: "Pay cash into an account." },
    { id: "bank-enquiry", label: "Ask about an account", description: "Ask a teller for help." },
  ],
  "meridian-bank": [
    { id: "bank-open", label: "Open an account", description: "Start a new account." },
    {
      id: "bank-card",
      label: "Ask about a card",
      description: "Ask about a debit or credit card.",
    },
  ],
  "old-town-library": [
    { id: "library-borrow", label: "Borrow a book", description: "Take a book out on loan." },
    {
      id: "library-find",
      label: "Find a book",
      description: "Ask the desk where a book is shelved.",
    },
  ],
  "fish-market": [
    { id: "market-buy", label: "Buy fish", description: "Choose from the vendor's stock." },
    {
      id: "market-catch",
      label: "Ask about today's catch",
      description: "See what came in today.",
    },
  ],
  "lagoon-hotel": [
    { id: "hotel-check-in", label: "Check in", description: "Check in at the front desk." },
    { id: "hotel-rooms", label: "Ask about rooms", description: "See which rooms are free." },
  ],
  "fuel-and-go": [
    { id: "fuel-pay", label: "Pay for fuel", description: "Pay at the forecourt office." },
    { id: "fuel-services", label: "Ask about services", description: "Ask about car services." },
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
    laptops: [TRY_IT, COMPARE_SPECS, SALES_ASSISTANT],
    desktops: [TRY_IT, COMPARE_SPECS, SALES_ASSISTANT],
    "laptops-extra": [COMPARE_MODELS],
    "desktops-extra": [COMPARE_MODELS],
    reception: [BOOK_DEMO, ASK_REPAIR],
    checkout: [CHECK_RECEIPT, PAY_DEVICE],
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
  "try-it": "You try it out.",
  "compare-specs": "Spec comparison is not connected yet.",
  "sales-assistant": "Sales help is not connected yet.",
  "compare-models": "You compared the two models.",
  "book-demo": "Demo booking is not connected yet.",
  "ask-repair": "Repair enquiries are not connected yet.",
  "check-receipt": "Receipts are not connected yet.",
  "pay-device": "Payment is not connected yet.",
  swing: "You swing for a while, then get off.",
  "cool-off": "You cool off at the splash pad.",
  "order-snack": "Your snack order is noted. Payment is not connected yet.",
  "park-menu": "The snack bar shows today's menu.",
  "order-drink": "Your drink order is noted. Payment is not connected yet.",
  "use-restroom": "You use the restroom.",
  "play-hopscotch": "You finish a round of hopscotch.",
  "kick-ball": "You play a game of ball with the other children.",
  "climb-frame": "You climb the frame and come back down.",
  "bank-deposit": "Deposits are not connected yet.",
  "bank-enquiry": "Account enquiries are not connected yet.",
  "bank-open": "Account opening is not connected yet.",
  "bank-card": "Card enquiries are not connected yet.",
  "library-borrow": "Loans are not connected yet.",
  "library-find": "The catalogue is not connected yet.",
  "market-buy": "Purchases are not connected yet.",
  "market-catch": "Today's catch is not connected yet.",
  "hotel-check-in": "Room check-in is not connected yet.",
  "hotel-rooms": "Room availability is not connected yet.",
  "fuel-pay": "Fuel payment is not connected yet.",
  "fuel-services": "Car services are not connected yet.",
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

/** Actions that take time. The player is busy for this many seconds, then the action completes. */
const TIMED_ACTIONS: Readonly<Record<string, number>> = {
  "compare-models": 10,
  swing: 10,
};

export function timedActionSeconds(actionId: string): number | null {
  return TIMED_ACTIONS[actionId] ?? null;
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

const SWING: SceneAction = {
  id: "swing",
  label: "Sit on the swing",
  description: "Swing for 10 seconds.",
};

/** Park objects by stop id. */
const PARK_ACTIONS: Record<string, readonly SceneAction[]> = {
  playground: [
    {
      id: "play-hopscotch",
      label: "Play hopscotch",
      description: "Jump through a round of hopscotch.",
    },
    { id: "kick-ball", label: "Kick a ball", description: "Join a game with the other children." },
    { id: "climb-frame", label: "Climb the frame", description: "Climb the playground frame." },
  ],
  swings: [SWING],
  splash: [{ id: "cool-off", label: "Cool off", description: "Cool off at the splash pad." }],
  snack: [
    { id: "order-snack", label: "Order a snack", description: "Order from the snack bar." },
    { id: "park-menu", label: "Ask about the menu", description: "See what the snack bar serves." },
  ],
  restrooms: [
    { id: "use-restroom", label: "Use the restroom", description: "Use the facilities." },
  ],
};

/** Park objects you can sit on. Sitting is the base action; the lounge also offers a drink. */
const PARK_SEAT_STOPS: ReadonlySet<string> = new Set(["seating", "lounge"]);
const PARK_LOUNGE_EXTRA: readonly SceneAction[] = [
  { id: "order-drink", label: "Order a drink", description: "Order from the pavilion lounge." },
];

/** Actions for a tapped park object. Empty when the object has none. */
export function parkStopActions(input: {
  stopId: string;
  seated: boolean;
}): readonly SceneAction[] {
  if (PARK_SEAT_STOPS.has(input.stopId)) {
    const base = [input.seated ? STAND_UP : SIT_DOWN];
    return input.stopId === "lounge" ? [...base, ...PARK_LOUNGE_EXTRA] : base;
  }
  return PARK_ACTIONS[input.stopId] ?? [];
}
