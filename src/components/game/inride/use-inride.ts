import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isActiveInRideStatus, type InRideStatus, type InRideTrip } from "@/game/inride";

export const INRIDE_KEY = ["inride"] as const;
const ACTIVE_REFRESH_MS = 3000;
const IDLE_REFRESH_MS = 15000;

type TripRow = {
  id: string;
  status: InRideStatus;
  suggested_fare_minor: number;
  offer_minor: number;
  counter_minor: number | null;
  agreed_fare_minor: number | null;
  created_at: string;
  agreed_at: string | null;
  arrived_at: string | null;
  riding_at: string | null;
  pickup: { name: string } | null;
  destination: { name: string } | null;
};

function toTrip(row: TripRow): InRideTrip {
  return {
    id: row.id,
    status: row.status,
    pickupName: row.pickup?.name ?? "your location",
    destinationName: row.destination?.name ?? "your destination",
    suggestedMinor: row.suggested_fare_minor,
    offerMinor: row.offer_minor,
    counterMinor: row.counter_minor,
    agreedMinor: row.agreed_fare_minor,
    createdAt: row.created_at,
    agreedAt: row.agreed_at,
    arrivedAt: row.arrived_at,
    ridingAt: row.riding_at,
  };
}

/** The suggested fare for a trip, from the town price list. */
export function useInRideFare() {
  return useQuery({
    queryKey: [...INRIDE_KEY, "fare"],
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await supabase
        .from("town_service_prices")
        .select("amount_minor")
        .eq("service", "inride_fare")
        .eq("active", true)
        .maybeSingle();
      if (error) throw error;
      return data?.amount_minor ?? null;
    },
  });
}

/** Places a rider can go to: every active location in town. */
export function useInRideDestinations() {
  return useQuery({
    queryKey: [...INRIDE_KEY, "destinations"],
    queryFn: async (): Promise<{ slug: string; name: string }[]> => {
      const { data, error } = await supabase
        .from("locations")
        .select("slug,name")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * The rider's recent trips. The server moves trips along when asked, so this calls inride_sync first.
 * It also tells the rider when a driver is outside.
 */
export function useInRideTrips() {
  const query = useQuery({
    queryKey: [...INRIDE_KEY, "trips"],
    refetchInterval: (state) =>
      state.state.data?.some((trip) => isActiveInRideStatus(trip.status))
        ? ACTIVE_REFRESH_MS
        : IDLE_REFRESH_MS,
    queryFn: async (): Promise<InRideTrip[]> => {
      const { error: syncError } = await supabase.rpc("inride_sync");
      if (syncError) throw syncError;
      const { data, error } = await supabase
        .from("inride_trips")
        .select(
          "id,status,suggested_fare_minor,offer_minor,counter_minor,agreed_fare_minor,created_at,agreed_at,arrived_at,riding_at,pickup:locations!inride_trips_pickup_location_id_fkey(name),destination:locations!inride_trips_destination_location_id_fkey(name)",
        )
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return ((data ?? []) as unknown as TripRow[]).map(toTrip);
    },
  });
  useInRideNotices(query.data);
  return query;
}

/** Tells the rider once when a driver counter-offers or is outside, as the trip changes. */
function useInRideNotices(trips: InRideTrip[] | undefined) {
  const seen = useRef(new Map<string, InRideStatus>());
  useEffect(() => {
    for (const trip of trips ?? []) {
      const before = seen.current.get(trip.id);
      if (before !== undefined && before !== trip.status) {
        if (trip.status === "counter_offer") toast("A driver sent a counter-offer.");
        if (trip.status === "driver_arrived")
          toast.success(`Your driver is outside ${trip.pickupName}. Head out to get in.`);
      }
      seen.current.set(trip.id, trip.status);
    }
  }, [trips]);
}
