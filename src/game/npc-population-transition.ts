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
  if (
    command.kind === "enter" &&
    (!agent.destination || !samePopulationScene(agent.destination, command.portal.interior))
  )
    return state;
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
    agents: state.agents.map((item) => {
      if (item.identity.id !== agent.identity.id) return item;
      const mappedHome = item.ownedHome?.residenceMapping;
      const mappedSceneSlug = mappedHome &&
        mappedHome.districtId === location.endpoint.destination.districtId &&
        mappedHome.districtId === item.identity.homeDistrictId &&
        mappedHome.compoundId === `${mappedHome.districtId}:${mappedHome.sceneSlug}:${mappedHome.obstacleId}`
          ? mappedHome.sceneSlug
          : null;
      const returnSceneSlug = mappedSceneSlug ??
        (item.residentialHome?.districtId === location.endpoint.destination.districtId &&
          item.residentialHome.districtId === item.identity.homeDistrictId
          ? item.residentialHome.sceneSlug
          : null);
      return {
        ...interruptPopulationExecution(item),
        location,
        venuePosition: command.kind === "enter" ? command.portal.entry : undefined,
        // A verified purchased lot takes precedence, even before its neighbourhood
        // scene is loaded and its pathfinder-checked assignment is materialized.
        neighborhoodReturn:
          command.kind === "exit" && returnSceneSlug
            ? { sceneSlug: returnSceneSlug, status: "walking" as const }
            : undefined,
      };
    }),
  };
}
