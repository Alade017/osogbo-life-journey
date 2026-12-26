import { useQuery } from "@tanstack/react-query";
import {
  type MissionChain,
  currentMissionStep,
  isChainReady,
  missionBoardCounts,
  missionChainOptions,
} from "@/lib/mission-chain-service";

const EMPTY: MissionChain[] = [];

/** Mission chains for the player, with the current step and counts derived once. */
export function useMissionChains() {
  const query = useQuery(missionChainOptions());
  const chains = query.data ?? EMPTY;
  return {
    ...query,
    chains,
    current: currentMissionStep(chains),
    counts: missionBoardCounts(chains),
    isChainReady,
  };
}
