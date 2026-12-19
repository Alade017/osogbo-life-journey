import { useCallback, useEffect, useState } from "react";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import type { NpcBudget, NpcInventory, NpcShopStockPurchase } from "@/game/npc-population-economy";
import {
  advancePopulationRuntime,
  createPopulationRuntime,
  type PopulationRuntime,
  type PopulationRuntimeInputs,
} from "@/game/npc-population-runtime";

/** Opt-in bridge for a future mounted population controller. No additional timer or server call.
 * Keep disabled until access and performed-activity adapters are available.
 */
export function usePopulationRuntime(
  inputs: PopulationRuntimeInputs,
  enabled: boolean,
  persistedBudgets?: readonly NpcBudget[],
  persistedInventories?: readonly NpcInventory[],
  persistedStockPurchases?: readonly NpcShopStockPurchase[],
  population?: readonly import("@/game/npc-population").PopulationIdentity[],
) {
  const clock = useOptionalGameTime();
  const time = clock?.simulation.gameTime;
  const characterId = clock?.simulation.character.id;
  const ready = clock?.ready === true && !clock.simulation.paused;
  const [state, setState] = useState<PopulationRuntime | null>(null);
  useEffect(() => {
    if (!enabled || !characterId || !time) {
      setState(null);
      return;
    }
    if (!ready) return;
    setState((previous) =>
      previous?.characterId === characterId
        ? (() => {
            const advanced = advancePopulationRuntime(previous, time, inputs);
            if (!population) return advanced;
            const identities = new Map(population.map((identity) => [identity.id, identity]));
            return {
              ...advanced,
              agents: advanced.agents.map((agent) => ({
                ...agent,
                identity: identities.get(agent.identity.id) ?? agent.identity,
              })),
            };
          })()
        : createPopulationRuntime(characterId, time, population, persistedBudgets, persistedInventories, persistedStockPurchases),
    );
  }, [enabled, characterId, time, ready, inputs, persistedBudgets, persistedInventories, persistedStockPurchases, population]);
  const dispatch = useCallback(
    (command: (current: PopulationRuntime) => PopulationRuntime) => {
      if (!enabled || !ready || !characterId) return;
      setState((current) => (current?.characterId === characterId ? command(current) : current));
    },
    [enabled, ready, characterId],
  );
  return { runtime: enabled && state?.characterId === characterId ? state : null, dispatch };
}
