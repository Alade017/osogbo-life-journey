import { useQuery } from "@tanstack/react-query";
import { useWorldClock } from "@/hooks/use-world-clock";
import {
  clockLabel,
  districtOutageWindow,
  districtPowerOutageAt,
  POWER_OUTAGE,
} from "@/lib/world-simulation";
import { fetchHomeDistrictState, HOME_DISTRICT_QUERY_KEY } from "@/lib/home-districts";

/** The player's district power: whether it is out now, when it ends, and which items are affected. */
export function useDistrictPower() {
  const world = useWorldClock();
  const state = useQuery({
    queryKey: [HOME_DISTRICT_QUERY_KEY],
    queryFn: fetchHomeDistrictState,
    staleTime: 60_000,
  });
  const district = state.data?.districts.find((item) => item.slug === state.data?.chosenSlug);
  if (!district || !world.data) {
    return { ready: false, outage: false, districtName: null, endsAt: null };
  }
  const window = districtOutageWindow(district.sortOrder, world.data.day);
  return {
    ready: true,
    outage: districtPowerOutageAt(district.sortOrder, world.data),
    districtName: district.name,
    endsAt: clockLabel(window.end),
    sortOrder: district.sortOrder,
  };
}

export function isElectricHomeItem(itemId: string) {
  return (POWER_OUTAGE.electricItems as readonly string[]).includes(itemId);
}
