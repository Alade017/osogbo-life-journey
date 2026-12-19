import type { VenueFixtureKind } from "@/lib/location-venue-designs";

/**
 * Actions a player can take on a scene object (a waiting chair or a reception desk).
 * Frontend-only for now: nothing here writes to the database. Receipts are local messages
 * until each service is connected.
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

const RECEPTION_ACTIONS: Record<string, readonly SceneAction[]> = {
  "community-clinic": [
    { id: "register", label: "Register", description: "Register as a patient at the front desk." },
    { id: "check-in", label: "Check in", description: "Check in for your appointment." },
    { id: "queue", label: "Ask about my queue", description: "Ask where you are in the queue." },
  ],
  "state-hospital": [
    { id: "register", label: "Register", description: "Register as a patient at the front desk." },
    { id: "check-in", label: "Check in", description: "Check in for your appointment." },
    { id: "queue", label: "Ask about my queue", description: "Ask where you are in the queue." },
  ],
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
};

/** Receipts shown after an action. Services without a connection say so plainly. */
const RECEIPTS: Record<string, string> = {
  "sit-down": "You sit down.",
  "stand-up": "You stand up.",
  register: "Registration form completed at the front desk.",
  "check-in": "You are checked in.",
  queue: "The desk will call your number when it is your turn.",
  report: "Your report is written up at the desk.",
  "file-case": "Case filing is not connected yet.",
  "case-status": "Case records are not connected yet.",
  hearing: "Hearing dates are not connected yet.",
};

const SEAT_KINDS: ReadonlySet<VenueFixtureKind> = new Set(["seat", "bench"]);
const RECEPTION_KIND: VenueFixtureKind = "counter";

export function isSeatKind(kind: VenueFixtureKind): boolean {
  return SEAT_KINDS.has(kind);
}

/**
 * Actions for a tapped object. A seat offers Sit down, or Stand up while the player is seated there.
 * A reception counter in a listed venue offers that venue's services. Anything else offers nothing.
 */
export function sceneObjectActions(input: {
  venueSlug: string;
  kind: VenueFixtureKind;
  seated: boolean;
}): readonly SceneAction[] {
  if (isSeatKind(input.kind)) return [input.seated ? STAND_UP : SIT_DOWN];
  if (input.kind === RECEPTION_KIND) return RECEPTION_ACTIONS[input.venueSlug] ?? [];
  return [];
}

/** The local receipt for an action, or an empty string when the action has none. */
export function sceneActionReceipt(actionId: string): string {
  return RECEIPTS[actionId] ?? "";
}
