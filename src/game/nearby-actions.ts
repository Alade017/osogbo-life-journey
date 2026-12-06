/** Actions offered by the floating pills above the nearest interactable target. */
export type NearbyActionId = "primary" | "bag" | "haggle" | "eat";

export interface NearbyAction {
  id: NearbyActionId;
  label: string;
  disabled: boolean;
}

/** Where the pills float: the target's scene position, its height, and the actions to show. */
export interface NearbySceneActions {
  x: number;
  y: number;
  height: number;
  actions: readonly NearbyAction[];
  onAction: (id: NearbyActionId) => void;
}

export type NearbyActionSource =
  | {
      kind: "zone";
      promptLabel: string;
      category: string;
      hasShop: boolean;
      hasHungerAction: boolean;
    }
  | { kind: "zoneNpc"; npcName: string }
  | {
      kind: "object";
      objectKind: "home" | "market" | "work" | "npc";
      name: string;
      enteringHome: boolean;
    };

/**
 * The actions for the target the player is standing next to. The first action is the primary one
 * (bound to the E key). Labels match the existing bottom-bar pill so the wording does not change.
 */
export function nearbyActionsFor(source: NearbyActionSource): NearbyAction[] {
  if (source.kind === "zone") {
    const actions: NearbyAction[] = [{ id: "primary", label: source.promptLabel, disabled: false }];
    if (source.category === "market") {
      actions.push({ id: "bag", label: "Bag", disabled: false });
      if (source.hasShop) actions.push({ id: "haggle", label: "Haggle", disabled: false });
      if (source.hasHungerAction) actions.push({ id: "eat", label: "Eat", disabled: false });
    }
    return actions;
  }

  if (source.kind === "zoneNpc") {
    return [{ id: "primary", label: `Chat · ${source.npcName}`, disabled: false }];
  }

  switch (source.objectKind) {
    case "home":
      return [
        {
          id: "primary",
          label: source.enteringHome ? "Opening your home..." : "Enter your home",
          disabled: source.enteringHome,
        },
      ];
    case "npc":
      return [{ id: "primary", label: `Talk with ${source.name}`, disabled: false }];
    case "work":
      return [{ id: "primary", label: `Work at ${source.name}`, disabled: false }];
    case "market":
      return [{ id: "primary", label: `Explore ${source.name}`, disabled: false }];
  }
}
