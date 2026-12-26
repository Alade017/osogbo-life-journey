import type { ComponentProps } from "react";
import { ElectronicsDepotScene } from "@/components/3d/ElectronicsDepotScene";
import {
  ELECTRONICS_DEPOT_SLUG,
  electronicsDepotRoute,
  electronicsDepotStops,
} from "@/game/electronics-depot";
import { WholesaleDepotVenue, type WholesaleDepotConfig } from "./WholesaleDepotVenue";

const config = {
  slug: ELECTRONICS_DEPOT_SLUG,
  interiorLabel: "Pallet storage and dispatch",
  stops: electronicsDepotStops,
  route: electronicsDepotRoute,
  Scene: ElectronicsDepotScene,
} satisfies WholesaleDepotConfig;

export function ElectronicsDepotVenue(
  props: Omit<ComponentProps<typeof WholesaleDepotVenue>, "config">,
) {
  return <WholesaleDepotVenue {...props} config={config} />;
}
