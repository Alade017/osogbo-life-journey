import { describe, it, expect } from "vitest";
import { createPopulationRuntime, type PopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import {
  observeMedicalVisit,
  type MedicalTreatmentOffer,
  type MedicalVisitObservation,
} from "@/game/npc-population-medical";
import { populationMedicalFacilities } from "@/game/npc-population-medical-access";
const base = createPopulationRuntime("player", INITIAL_GAME_TIME),
  npc = base.agents[0]!;
const scene = {
  kind: "venue",
  districtId: "isale-aro",
  locationSlug: "community-clinic",
  landmarkId: "community-clinic",
} as const;
const start = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
const agent = {
  ...npc,
  needs: { ...npc.needs, health: 10 },
  destination: scene,
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  effectiveDecision: {
    activity: "medical-care",
    place: "clinic",
    reason: "health",
    startedAt: start,
  } as const,
};
const initial: PopulationRuntime = { ...base, agents: [agent] };
// Synthetic test offer; no production treatment price or reward.
const offer: MedicalTreatmentOffer = {
  id: "test-care",
  facilityId: "community-clinic",
  price: 1,
  durationMinutes: 2,
  healthRestore: 60,
  available: true,
};
const observe = (
  state: PopulationRuntime,
  offset: number,
  phase: MedicalVisitObservation["phase"],
  patch: Partial<MedicalVisitObservation> = {},
  quote = offer,
) =>
  observeMedicalVisit(
    { ...state, time: advanceGameTime(base.time, offset) },
    npc.identity.id,
    quote,
    {
      session: "mount",
      minute: start + offset,
      facilityId: "community-clinic",
      scene,
      phase,
      position: [0, 0],
      target: [0, 0],
      staffId: "test-doctor",
      staffAvailable: true,
      reservedForNpcId: npc.identity.id,
      active: true,
      ...patch,
    },
  );
describe("NPC medical visits", () => {
  it("discovers only built active human healthcare interiors", () => {
    expect(
      populationMedicalFacilities(() => true)
        .map((f) => f.scene.locationSlug)
        .sort(),
    ).toEqual(["community-clinic", "osun-specialist-hospital"]);
    expect(populationMedicalFacilities(() => false)).toEqual([]);
  });
  it("requires reception, waiting and consecutive treatment before atomic payment and recovery", () => {
    expect(observe(initial, 0, "treatment").accepted).toBe(false);
    const check = observe(initial, 0, "reception").state,
      wait = observe(check, 1, "waiting").state;
    const begin = observe(wait, 2, "treatment").state,
      one = observe(begin, 3, "treatment").state;
    expect(one.agents[0]?.needs.health).toBe(10);
    const done = observe(one, 4, "treatment");
    expect(done.accepted).toBe(true);
    expect(done.state.agents[0]?.needs.health).toBe(70);
    expect(done.state.agents[0]?.budget.cash).toBe(npc.budget.cash - 1);
    expect(observe(done.state, 5, "treatment").accepted).toBe(false);
  });
  it("rejects unaffordable care and interrupts when staff or quote changes", () => {
    expect(
      observe(initial, 0, "reception", {}, { ...offer, price: npc.budget.cash + 1 }).accepted,
    ).toBe(false);
    const check = observe(initial, 0, "reception").state,
      wait = observe(check, 1, "waiting").state;
    expect(observe(wait, 2, "treatment", { staffAvailable: false }).accepted).toBe(false);
    expect(observe(wait, 2, "treatment", {}, { ...offer, price: 2 }).accepted).toBe(false);
    const begin = observe(wait, 2, "treatment").state;
    expect(observe(begin, 5, "treatment").state.agents[0]?.needs.health).toBe(10);
  });
});
