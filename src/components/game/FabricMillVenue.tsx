import { FabricMillScene } from "@/components/3d/FabricMillScene";
import { FABRIC_MILL_SLUG, fabricMillRoute, fabricMillStops } from "@/game/fabric-mill";
import { WholesaleDepotVenue, type WholesaleDepotConfig } from "./WholesaleDepotVenue";
import type { ComponentProps } from "react";

const config = {
  slug: FABRIC_MILL_SLUG,
  interiorLabel: "Wholesale showroom and packing",
  stops: fabricMillStops,
  route: fabricMillRoute,
  Scene: FabricMillScene,
} satisfies WholesaleDepotConfig;

export function FabricMillVenue(props: Omit<ComponentProps<typeof WholesaleDepotVenue>, "config">) {
  return <WholesaleDepotVenue {...props} config={config} />;
}
