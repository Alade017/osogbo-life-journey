import type { ComponentProps } from "react";
import { HardwareDepotScene } from "@/components/3d/HardwareDepotScene";
import { HARDWARE_DEPOT_SLUG, hardwareDepotRoute, hardwareDepotStops } from "@/game/hardware-depot";
import { WholesaleDepotVenue, type WholesaleDepotConfig } from "./WholesaleDepotVenue";

const config = {
  slug: HARDWARE_DEPOT_SLUG,
  interiorLabel: "Household showroom and hardware aisles",
  stops: hardwareDepotStops,
  route: hardwareDepotRoute,
  Scene: HardwareDepotScene,
} satisfies WholesaleDepotConfig;

export function HardwareDepotVenue(
  props: Omit<ComponentProps<typeof WholesaleDepotVenue>, "config">,
) {
  return <WholesaleDepotVenue {...props} config={config} />;
}
