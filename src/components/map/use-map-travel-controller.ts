import { mapArrivalSearch } from "@/components/map/map-location-links";
import { preloadVenueModule } from "@/components/game/venue-preloader";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { ATAOJA_STATION_LANDMARK } from "@/game/ataoja-station";
import { toast } from "sonner";
import { useCallback, useLayoutEffect, useReducer, useRef } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { q, rpc, type Character } from "@/lib/game";
import { clearPendingDepartureFromHome, requestDepartureFromHome } from "@/lib/home-departure";
import { hasConfirmedHomeDeparture } from "@/lib/home-departure-query";
import type { TravelMode } from "@/lib/transport-service";
import {
  initialMapTravelState,
  mapTravelBusy,
  mapTravelError,
  reduceMapTravelState,
  type MapTravelTab,
} from "./map-travel-state";

type Player = Pick<Character, "id" | "user_id" | "inside_home_property_id"> &
  Partial<Pick<Character, "current_location_id">>;

/** What the map needs to animate a confirmed trip: where it started and what it cost in time. */
export type TripAnimationRequest = {
  originLocationId: string | null;
  destinationLandmarkId: string;
  destinationLocationId: string;
  mode: TravelMode;
  minutes: number;
};
/** Owns one destination flow. A confirmed trip can only retry synchronisation, never payment. */
export function useMapTravelController<T extends { id: string }>({
  character,
  queryClient,
  navigate,
  animateTrip,
}: {
  character: Player | null | undefined;
  /** Shows the trip on the map; resolves when it finishes. Cosmetic only: never blocks arrival. */
  animateTrip?: ((request: TripAnimationRequest) => Promise<void>) | undefined;
  queryClient: QueryClient;
  navigate: (
    options:
      | { to: "/house" }
      | {
          to: "/location/$slug";
          params: { slug: string };
          search?: {
            landmark: string;
          };
        },
  ) => Promise<unknown>;
}) {
  const [state, dispatch] = useReducer(reduceMapTravelState<T>, initialMapTravelState<T>());
  const mounted = useRef(false);
  const generation = useRef(0);
  const actor = useRef<string | null>(null);
  const inFlight = useRef<object | null>(null);
  const confirmed = useRef<string | null>(null);
  const characterId = character?.id;
  const accountId = character?.user_id;
  useLayoutEffect(() => {
    const lifecycle = generation;
    mounted.current = true;
    return () => {
      mounted.current = false;
      lifecycle.current++;
    };
  }, []);
  useLayoutEffect(() => {
    const key = characterId && accountId ? `${accountId}:${characterId}` : null;
    if (actor.current !== null && actor.current !== key) {
      generation.current++;
      inFlight.current = null;
      confirmed.current = null;
      dispatch({ type: "reset" });
    }
    actor.current = key;
  }, [characterId, accountId]);
  const select = useCallback((landmark: T, tab: MapTravelTab = "travel") => {
    if (inFlight.current || confirmed.current) return;
    dispatch({ type: "select", landmark, tab });
  }, []);
  const close = useCallback(() => {
    if (!inFlight.current && !confirmed.current) dispatch({ type: "close" });
  }, []);
  const setTab = useCallback((tab: MapTravelTab) => dispatch({ type: "tab", tab }), []);
  const selectMode = useCallback((mode: TravelMode) => dispatch({ type: "mode", mode }), []);

  async function syncArrival(destinationId: string, version: number) {
    const current = () => mounted.current && generation.current === version;
    try {
      // A confirmed trip must read a fresh authoritative location before mounting the destination.
      const saved = await queryClient.fetchQuery({ ...q.character(), staleTime: 0 });
      if (!current()) return;
      if (
        !saved ||
        saved.id !== characterId ||
        saved.current_location_id !== destinationId ||
        saved.inside_home_property_id
      ) {
        dispatch({
          type: "fail",
          message:
            "Travel is confirmed, but the saved destination has not refreshed yet. Retry loading; your trip will not be charged again.",
        });
        return;
      }
      const locations = await queryClient.fetchQuery(q.locations());
      if (!current()) return;
      const destination = locations?.find((location) => location.id === destinationId);
      if (!destination?.slug) throw new Error("Saved destination is unavailable.");
      const search = mapArrivalSearch(destination.slug, state.landmark?.id);
      // Load the venue scene while the map shows loading; the venue opens already prepared.
      const venueSlug = search?.landmark ?? destination.slug;
      dispatch({ type: "prepare" });
      await preloadVenueModule(
        venueSlug,
        getLocationVenueDesign(venueSlug, destination.name),
        destination.id,
      );
      if (!current()) return;
      await navigate({
        to: "/location/$slug",
        params: { slug: destination.slug },
        ...(search && { search }),
      });
      if (current()) {
        toast.success("Arrived at your destination", { id: `map-arrival-${destinationId}` });
        dispatch({ type: "arrived" });
      }
    } catch {
      if (current())
        dispatch({
          type: "fail",
          message:
            "Travel is confirmed, but your destination could not be loaded. Retry loading; your trip will not be charged again.",
        });
    }
  }
  async function confirm(destinationId: string, mode: TravelMode) {
    // Landmark identifiers are not server location identifiers.
    if (inFlight.current || confirmed.current || !state.landmark || !destinationId) return;
    if (!character?.id || !character.user_id) {
      dispatch({
        type: "fail",
        message: "Your player details are still loading. Please try again shortly.",
      });
      return;
    }
    const token = {};
    inFlight.current = token;
    const version = generation.current;
    const current = () => mounted.current && generation.current === version;
    dispatch({ type: "start" });
    try {
      let departing = false;
      try {
        if (character.inside_home_property_id)
          departing = await hasConfirmedHomeDeparture(queryClient, character);
      } catch {
        if (current())
          dispatch({
            type: "fail",
            message: "Your home status could not be checked. Try again; travel has not started.",
          });
        return;
      }
      if (!current()) return;
      if (departing) {
        dispatch({ type: "start", departing: true });
        const departure = requestDepartureFromHome({
          locationId: destinationId,
          mode,
          ...(state.landmark.id === ATAOJA_STATION_LANDMARK && { landmark: state.landmark.id }),
        });
        try {
          await navigate({ to: "/house" });
        } catch {
          clearPendingDepartureFromHome(departure);
          if (current())
            dispatch({
              type: "fail",
              message:
                "Your home exit could not be opened. Please try again; travel has not started.",
            });
        }
        return;
      }
      // Captured before the trip moves the character, so the map can draw where it started.
      const originLocationId = character?.current_location_id ?? null;
      let minutes = 0;
      try {
        const trip = await rpc.travelToLocation({ locationId: destinationId, mode });
        // The trip is paid for by now: a missing duration only shortens the animation.
        minutes = trip?.travel_minutes ?? 0;
      } catch (error) {
        if (current()) dispatch({ type: "fail", message: mapTravelError(error) });
        return;
      }
      if (!current()) return;
      confirmed.current = destinationId;
      dispatch({ type: "confirmed", destinationId });
      if (animateTrip) {
        try {
          await animateTrip({
            originLocationId,
            destinationLandmarkId: state.landmark.id,
            destinationLocationId: destinationId,
            mode,
            minutes,
          });
        } catch {
          // The trip is paid for; a failed animation must not hold the arrival.
        }
        if (!current()) return;
      }
      try {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["character"], refetchType: "none" }),
          queryClient.invalidateQueries({ queryKey: ["locations"], refetchType: "none" }),
          queryClient.invalidateQueries({ queryKey: ["wallet"] }),
          queryClient.invalidateQueries({ queryKey: ["worldClock"] }),
          queryClient.invalidateQueries({ queryKey: ["visits"] }),
        ]);
        if (!current()) return;
        window.dispatchEvent(new Event("osogbo:server-state-changed"));
        await syncArrival(destinationId, version);
      } catch {
        if (current())
          dispatch({
            type: "fail",
            message:
              "Your trip is confirmed. Some game data could not refresh. Retry destination loading; you will not be charged again.",
          });
      }
    } finally {
      if (inFlight.current === token) inFlight.current = null;
    }
  }
  async function retryArrival() {
    const destinationId = confirmed.current;
    if (!destinationId || inFlight.current) return;
    const token = {};
    inFlight.current = token;
    dispatch({ type: "sync" });
    try {
      await syncArrival(destinationId, generation.current);
    } finally {
      if (inFlight.current === token) inFlight.current = null;
    }
  }
  return {
    state,
    select,
    close,
    setTab,
    selectMode,
    confirm,
    retryArrival,
    busy: mapTravelBusy(state.phase),
    arrivalConfirmed: !!state.confirmedDestinationId,
    canDismiss: !mapTravelBusy(state.phase) && !state.confirmedDestinationId,
  };
}
