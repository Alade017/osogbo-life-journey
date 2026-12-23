import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MissionStep = {
  id: string;
  position: number;
  title: string;
  metric: string;
  target: number;
  progress: number;
  completed: boolean;
};
export type MissionChain = {
  id: string;
  slug: string;
  title: string;
  description: string;
  rewardMoney: number;
  rewardXp: number;
  claimed: boolean;
  steps: MissionStep[];
};
export type MissionChainClaim = { money: number; xp: number };

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const invalid = () => new Error("Missions could not be read. Refresh and try again.");

function parseStep(v: unknown): MissionStep {
  if (
    !object(v) ||
    typeof v["id"] !== "string" ||
    typeof v["title"] !== "string" ||
    typeof v["metric"] !== "string" ||
    !count(v["position"]) ||
    !count(v["target"]) ||
    !count(v["progress"]) ||
    typeof v["completed"] !== "boolean"
  )
    throw invalid();
  return {
    id: v["id"],
    position: v["position"],
    title: v["title"],
    metric: v["metric"],
    target: v["target"],
    progress: v["progress"],
    completed: v["completed"],
  };
}

function parseChain(v: unknown): MissionChain {
  if (
    !object(v) ||
    typeof v["id"] !== "string" ||
    typeof v["slug"] !== "string" ||
    typeof v["title"] !== "string" ||
    typeof v["description"] !== "string" ||
    !count(v["rewardMoney"]) ||
    !count(v["rewardXp"]) ||
    typeof v["claimed"] !== "boolean" ||
    !Array.isArray(v["steps"])
  )
    throw invalid();
  return {
    id: v["id"],
    slug: v["slug"],
    title: v["title"],
    description: v["description"],
    rewardMoney: v["rewardMoney"],
    rewardXp: v["rewardXp"],
    claimed: v["claimed"],
    steps: v["steps"].map(parseStep),
  };
}

export async function getMissionChains(): Promise<MissionChain[]> {
  const { data, error } = await supabase.rpc("mission_chain_overview");
  if (error) throw new Error("Missions could not be loaded. Try again.");
  if (data === null) return [];
  if (!Array.isArray(data)) throw invalid();
  return data.map(parseChain);
}

export async function claimMissionChain(chainId: string): Promise<MissionChainClaim> {
  const { data, error } = await supabase.rpc("claim_mission_chain", { p_chain_id: chainId });
  if (error) throw new Error(error.message);
  if (!object(data) || !count(data["money"]) || !count(data["xp"])) throw invalid();
  return { money: data["money"], xp: data["xp"] };
}

export const missionChainOptions = () =>
  queryOptions({ queryKey: ["missionChains"] as const, queryFn: getMissionChains });

/** The first unclaimed chain and its first unfinished step. A null step means the chain is ready to claim. */
export function currentMissionStep(
  chains: readonly MissionChain[],
): { chain: MissionChain; step: MissionStep | null } | null {
  for (const chain of chains) {
    if (chain.claimed) continue;
    const step = chain.steps.find((s) => !s.completed) ?? null;
    return { chain, step };
  }
  return null;
}

export function missionBoardCounts(chains: readonly MissionChain[]) {
  const done = chains.filter((c) => c.claimed).length;
  const ready = chains.filter(
    (c) => !c.claimed && c.steps.length > 0 && c.steps.every((s) => s.completed),
  ).length;
  return { done, total: chains.length, ready };
}

export function isChainReady(chain: MissionChain): boolean {
  return !chain.claimed && chain.steps.length > 0 && chain.steps.every((s) => s.completed);
}
