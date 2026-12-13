import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { NpcResidentialPortal } from "./npc-population-residential-interior";

export type NpcResidentialVisit = Readonly<{
  residenceId: string;
  householdId: string;
  lotId: string;
  districtId: string;
  sceneSlug: string;
  obstacleId: string;
  houseTypeId: string;
  floor: 0;
  phase: "entering" | "inside" | "exiting";
  decisionMinute: number;
  enteredMinute: number | null;
  lastTransitionMinute: number;
}>;

export type NpcResidentialVisitCommand =
  | { kind: "begin-entry"; npcId: string; portal: NpcResidentialPortal; minute: number; atCourtyardApproach: boolean }
  | { kind: "confirm-entry"; npcId: string; portal: NpcResidentialPortal; minute: number; mountedResidenceId: string }
  | { kind: "cancel-entry"; npcId: string; portal: NpcResidentialPortal; minute: number; atCourtyardApproach: boolean }
  | { kind: "begin-exit"; npcId: string; portal: NpcResidentialPortal; minute: number; atInteriorThreshold: boolean }
  | { kind: "confirm-exit"; npcId: string; portal: NpcResidentialPortal; minute: number; outsideGate: boolean };

const validMinute = (minute: number) => Number.isSafeInteger(minute) && minute >= 0;
const runtimeMinute = (time: PopulationRuntime["time"]) =>
  (time.day - 1) * 1440 + time.hour * 60 + time.minute;
const samePortal = (visit: NpcResidentialVisit, portal: NpcResidentialPortal) =>
  visit.residenceId === portal.residenceId &&
  visit.householdId === portal.householdId &&
  visit.lotId === portal.lotId &&
  visit.districtId === portal.districtId &&
  visit.sceneSlug === portal.sceneSlug &&
  visit.obstacleId === portal.obstacleId &&
  visit.houseTypeId === portal.houseTypeId &&
  visit.floor === portal.floor;
const homeActivity = (agent: PopulationAgent) =>
  agent.effectiveDecision?.place === "home" &&
  ["sleep", "rest", "wash", "toilet", "prepare", "eat"].includes(agent.effectiveDecision.activity);

function canStartEntry(agent: PopulationAgent, portal: NpcResidentialPortal) {
  const location = agent.location;
  return agent.identity.source === "generated" &&
    agent.reaction === "routine" &&
    homeActivity(agent) &&
    !!agent.effectiveDecision &&
    !!agent.destination &&
    agent.destination.kind === "district" &&
    agent.destination.districtId === portal.districtId &&
    !agent.destination.locationSlug &&
    !agent.destination.landmarkId &&
    !!location &&
    !location.journey &&
    location.endpoint.destination.kind === "district" &&
    location.endpoint.destination.districtId === portal.districtId &&
    portal.restStation.residenceId === portal.residenceId &&
    portal.restStation.authorizedNpcIds.includes(agent.identity.id);
}

function updateAgent(
  state: PopulationRuntime,
  agent: PopulationAgent,
  residentialVisit: NpcResidentialVisit | undefined,
): PopulationRuntime {
  return {
    ...state,
    agents: state.agents.map((item) =>
      item.identity.id === agent.identity.id ? { ...item, residentialVisit } : item,
    ),
  };
}

/**
 * Residential boundaries are explicit scene transitions, not continuous movement between
 * neighborhood and house coordinate spaces. A scene adapter must provide the arrival evidence.
 * The state machine never teleports an NPC or changes its road-grid location.
 */
export function applyNpcResidentialVisitCommand(
  state: PopulationRuntime,
  command: NpcResidentialVisitCommand,
): PopulationRuntime {
  if (!validMinute(command.minute) || command.minute !== runtimeMinute(state.time)) return state;
  const agent = state.agents.find((item) => item.identity.id === command.npcId);
  if (!agent || agent.identity.source !== "generated") return state;
  const visit = agent.residentialVisit;
  const previousMinute = visit?.lastTransitionMinute ?? -1;
  if (command.minute < previousMinute) return state;

  switch (command.kind) {
    case "begin-entry": {
      if (
        visit ||
        !command.atCourtyardApproach ||
        !canStartEntry(agent, command.portal) ||
        !agent.effectiveDecision
      ) return state;
      return updateAgent(state, agent, {
        residenceId: command.portal.residenceId,
        householdId: command.portal.householdId,
        lotId: command.portal.lotId,
        districtId: command.portal.districtId,
        sceneSlug: command.portal.sceneSlug,
        obstacleId: command.portal.obstacleId,
        houseTypeId: command.portal.houseTypeId,
        floor: 0,
        phase: "entering",
        decisionMinute: agent.effectiveDecision.startedAt,
        enteredMinute: null,
        lastTransitionMinute: command.minute,
      });
    }
    case "confirm-entry": {
      if (
        !visit ||
        visit.phase !== "entering" ||
        !samePortal(visit, command.portal) ||
        command.mountedResidenceId !== command.portal.residenceId ||
        !command.portal.restStation.authorizedNpcIds.includes(agent.identity.id)
      ) return state;
      return updateAgent(state, agent, {
        ...visit,
        phase: "inside",
        enteredMinute: command.minute,
        lastTransitionMinute: command.minute,
      });
    }
    case "cancel-entry": {
      if (
        !visit ||
        visit.phase !== "entering" ||
        !samePortal(visit, command.portal) ||
        !command.atCourtyardApproach
      ) return state;
      return updateAgent(state, agent, undefined);
    }
    case "begin-exit": {
      if (
        !visit ||
        visit.phase !== "inside" ||
        !samePortal(visit, command.portal) ||
        !command.atInteriorThreshold
      ) return state;
      return updateAgent(state, agent, {
        ...visit,
        phase: "exiting",
        lastTransitionMinute: command.minute,
      });
    }
    case "confirm-exit": {
      if (
        !visit ||
        visit.phase !== "exiting" ||
        !samePortal(visit, command.portal) ||
        !command.outsideGate
      ) return state;
      return updateAgent(state, agent, undefined);
    }
  }
}
