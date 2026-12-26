import type { ComponentProps } from "react";
import { DrinksDepotScene } from "@/components/3d/DrinksDepotScene";
import { DRINKS_DEPOT_SLUG, drinksDepotRoute, drinksDepotStops } from "@/game/drinks-depot";
import { WholesaleDepotVenue, type WholesaleDepotConfig } from "./WholesaleDepotVenue";

const config = {
  slug: DRINKS_DEPOT_SLUG,
  interiorLabel: "Wholesale floor and cold storage",
  stops: drinksDepotStops,
  route: drinksDepotRoute,
  Scene: DrinksDepotScene,
} satisfies WholesaleDepotConfig;

export function DrinksDepotVenue(
  props: Omit<ComponentProps<typeof WholesaleDepotVenue>, "config">,
) {
  return <WholesaleDepotVenue {...props} config={config} />;
}
