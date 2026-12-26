import { formatNaira } from "@/lib/game";
import { NEED_RULES, type NeedName } from "@/lib/life-simulation";

/** Price text for an action card: "Free" or the naira amount. */
export function actionCostLabel(cost: number) {
  return cost > 0 ? formatNaira(cost) : "Free";
}

/** The need gains of an action, as labelled effects, e.g. [{ stat: "energy", label: "Energy" }]. */
export function effectsOf(needs: Partial<Record<NeedName, number>>) {
  return Object.entries(needs)
    .filter(([, value]) => (value ?? 0) > 0)
    .map(([need]) => ({
      stat: need,
      label: NEED_RULES[need as NeedName].label,
    }));
}
