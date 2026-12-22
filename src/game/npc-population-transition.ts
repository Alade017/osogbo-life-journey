import { interruptPopulationExecution } from "./npc-population-interruption";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationEnvironment } from "./npc-population-environment";
import {
  confirmPopulationPortalEntry,
  confirmPopulationPortalExit,
  type PopulationScenePortal,
} from "./npc-population-portal";
import { samePopulationScene } from "./npc-population-scene";
import type { WalkPoint } from "./grid-walk-path";

export type PopulationPortalCommand =
  | {
      kind: "enter";
      npcId: string;
      portal: PopulationScenePortal;
      entryReady: boolean;
      canWalk: (point: WalkPoint) => boolean;
      environment: PopulationEnvironment;
    }
  | { kind: "exit"; npcId: string; portal: PopulationScenePortal; position: WalkPoint };

/** Atomic local transition. The adapter supplies actual departure/entry evidence;
 * scene loading by the player alone never grants NPC ownership.
 */
export function applyPopulationPortalCommand(
  state: PopulationRuntime,
  command: PopulationPortalCommand,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === command.npcId);
  if (!agent?.location || agent.identity.source !== "generated") return state;
  if (command.kind === "enter") {
    const approach = command.portal.exteriorApproach;
    const confirmed = agent.venueApproach;
    const decision = agent.effectiveDecision;
    if (
      !approach ||
      !confirmed ||
      confirmed.status !== "arrived" ||
      confirmed.sceneSlug !== command.portal.interior.locationSlug ||
      confirmed.landmarkId !== command.portal.interior.landmarkId ||
      confirmed.decisionMinute !== decision?.startedAt ||
      !decision ||
      agent.identity.homeDistrictId !== command.portal.interior.districtId ||
      ![confirmed.position.x, confirmed.position.y].every(Number.isFinite) ||
      !agent.destination ||
      !samePopulationScene(agent.destination, command.portal.interior) ||
      Math.hypot(
        confirmed.position.x - approach.approachPoint.x,
        confirmed.position.y - approach.approachPoint.y,
      ) > 0.35
    ) return state;
  }
  const location =
    command.kind === "enter"
      ? confirmPopulationPortalEntry({
          location: agent.location,
          portal: command.portal,
          time: state.time,
          environment: command.environment,
          canWalk: command.canWalk,
          entryReady: command.entryReady,
        })
      : confirmPopulationPortalExit(agent.location, command.portal, command.position);
  if (!location) return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item.identity.id === agent.identity.id
        ? {
            ...interruptPopulationExecution(item),
            location,
            venuePosition: command.kind === "enter" ? command.portal.entry : undefined,
            neighborhoodReturn:
              command.kind === "exit" &&
              command.portal.interior.locationSlug &&
              location.endpoint.destination.districtId === item.identity.homeDistrictId
                ? {
                    sceneSlug: command.portal.interior.locationSlug,
                    status: "walking" as const,
                    ...(item.venueApproach?.status === "arrived" &&
                      item.venueApproach.sceneSlug === command.portal.interior.locationSlug &&
                      item.venueApproach.landmarkId === command.portal.interior.landmarkId
                      ? { position: item.venueApproach.position }
                      : {}),
                  }
                : undefined,
          }
        : item,
    ),
  };
}
