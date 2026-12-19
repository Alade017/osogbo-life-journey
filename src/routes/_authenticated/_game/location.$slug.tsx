import { bukaLocation } from "@/game/buka-compound";
import { eleganceTechHub } from "@/game/elegance-tech-hub";
import { isRetiredLocation } from "@/lib/retired-locations";
import { artCraftGallery } from "@/game/art-craft-gallery";
import { ELECTRONICS_WORLD_SLUG } from "@/game/electronics-world";
import {
  ATAOJA_STATION_LANDMARK,
  ATAOJA_STATION_NAME,
  ataojaArrivalSearch,
} from "@/game/ataoja-station";
import { SALON_TAILOR_DISTRICT, SALON_TAILOR_NAME, SALON_TAILOR_SLUG } from "@/game/salon-tailor";
import { BEAUTY_SPA_DISTRICT, BEAUTY_SPA_ID, BEAUTY_SPA_NAME } from "@/game/beauty-spa";
import {
  HARDWARE_DEPOT_LOCATION,
  HARDWARE_DEPOT_NAME,
  HARDWARE_DEPOT_SLUG,
} from "@/game/hardware-depot";
import { ELECTRONICS_DEPOT_SLUG, ELECTRONICS_DEPOT_TAGLINE } from "@/game/electronics-depot";
import { freedomPark } from "@/game/freedom-park";
import { EAST_TRANSIT_TERMINAL_SLUG } from "@/game/east-transit-terminal";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { RIVERSIDE_FOOD_COURT_SLUG } from "@/game/riverside-food-court";
import { COMMUNITY_EVENT_CENTRE_SLUG } from "@/game/community-event-centre";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { useDestinationSceneFrame } from "@/hooks/use-destination-scene-frame";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { toast } from "sonner";
import { requestMapTimedCommand } from "@/lib/map-api";
import { GraduationCap, Utensils } from "lucide-react";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { parseAppTheme } from "@/lib/app-theme";
import { ActionTimerRing } from "@/components/game/ActionTimerRing";
import { parsePlaceTimer } from "@/lib/map-place-timer";
import { pageMeta } from "@/lib/seo";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import "@/components/game/destination-scene.css";
import { VenueStatusBar } from "@/components/game/VenueStatusBar";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/game/ui";
import { TravelPanel } from "@/components/game/TravelPanel";
import { clearPendingDepartureFromHome, requestDepartureFromHome } from "@/lib/home-departure";
import { hasConfirmedHomeDeparture } from "@/lib/home-departure-query";
import { initialTravelState, travelReducer } from "@/lib/travel-state";
import { getDrivingRoute, hasValidCoordinates } from "@/lib/route-service";
import {
  allowedTravelModes,
  CAR_OWNERSHIP_HINT,
  estimateTrip,
  getAvailableTravelModes,
  travelAnimationDurationMs,
  validateTripRequest,
} from "@/lib/transport-service";
import { useWorldClock } from "@/hooks/use-world-clock";
import { useOwnsCar } from "@/hooks/use-owns-car";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { CityEventParticipation } from "@/components/game/CityEventParticipation";
import { LocationActivities } from "@/components/game/LocationActivities";
import { VenueServicesSheet } from "@/components/game/VenueServicesSheet";
import { PartyVenuePanel } from "@/components/game/PartyVenuePanel";
import { LocationVenueScene } from "@/components/game/LocationVenueScene";
import {
  adjustedTripMinutes,
  travelConditionAdjustment,
  weatherForDay,
} from "@/lib/world-simulation";
import {
  getLocationVenueDesign,
  hasAuthoritativeLocationArrival,
} from "@/lib/location-venue-designs";
import { preloadVenueModule } from "@/components/game/venue-preloader";
import { canPreloadVenueInBrowser } from "@/lib/venue-preload-policy";

export const Route = createFileRoute("/_authenticated/_game/location/$slug")({
  head: () => pageMeta("District", "Visit a district of Osogbo."),
  validateSearch: (search): { landmark?: string } =>
    search["landmark"] === ATAOJA_STATION_LANDMARK ||
    search["landmark"] === SALON_TAILOR_SLUG ||
    search["landmark"] === BEAUTY_SPA_ID ||
    search["landmark"] === bukaLocation.id
      ? { landmark: search["landmark"] }
      : {},
  component: LocationPage,
});

function LocationPage() {
  const navigate = useNavigate();
  const { data: worldTime } = useWorldClock();
  const gameTime = worldTime ?? INITIAL_GAME_TIME;
  const weather = weatherForDay(gameTime.day);
  const { slug } = Route.useParams();
  const { landmark } = Route.useSearch();
  const isBukaVisit = slug === bukaLocation.district && landmark === bukaLocation.id;
  const isSpaVisit = slug === BEAUTY_SPA_DISTRICT && landmark === BEAUTY_SPA_ID;
  const stationSearch = ataojaArrivalSearch(slug, landmark);
  const isStation = Boolean(stationSearch);
  const isSalonDistrictVisit = slug === SALON_TAILOR_DISTRICT && landmark === SALON_TAILOR_SLUG;
  const sceneSlug = isBukaVisit
    ? bukaLocation.id
    : isSpaVisit
      ? BEAUTY_SPA_ID
      : isSalonDistrictVisit
        ? SALON_TAILOR_SLUG
        : (stationSearch?.landmark ?? slug);
  const [travelState, dispatchTravel] = useReducer(travelReducer, initialTravelState);
  const travelStartTimer = useRef<number | null>(null);
  const travelPreflight = useRef<object | null>(null);
  const queryClient = useQueryClient();
  const { data: locations, isLoading, isSuccess: locationsReady } = useQuery(q.locations());
  const { data: character } = useQuery(q.character());
  const { data: profile } = useQuery(q.profile());
  const runningActivity = parsePlaceTimer(character?.map_timed_action);
  const cancelActivity = useMutation({
    mutationFn: () => {
      const accountId = character?.user_id;
      if (!accountId) throw new Error("Player account is not ready.");
      return requestMapTimedCommand("cancel", accountId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: q.character().queryKey }),
    onError: () => toast.error("The activity could not be cancelled. Please try again."),
  });
  const { data: ownsCar = false } = useOwnsCar(character?.id);
  const { data: wallet } = useQuery(q.wallet());
  const { data: places, isPending: placesPending, isError: placesFailed } = useQuery(q.places());
  const hardwareDepot = slug === HARDWARE_DEPOT_SLUG;
  const savedLocation = isRetiredLocation(slug)
    ? undefined
    : locations?.find((l) => l.slug === (hardwareDepot ? HARDWARE_DEPOT_LOCATION : slug));
  const loc = useMemo(() => {
    if (!savedLocation) return undefined;
    if (hardwareDepot)
      return {
        ...savedLocation,
        name: HARDWARE_DEPOT_NAME,
        tagline: "Household goods, tools and building materials",
      };
    if (slug === specialistHospital.slug)
      return { ...savedLocation, name: specialistHospital.name };
    if (slug === ELECTRONICS_DEPOT_SLUG)
      return { ...savedLocation, tagline: ELECTRONICS_DEPOT_TAGLINE };
    return savedLocation;
  }, [hardwareDepot, savedLocation, slug]);
  const venueName = isBukaVisit
    ? bukaLocation.name
    : isSpaVisit
      ? BEAUTY_SPA_NAME
      : isStation
        ? ATAOJA_STATION_NAME
        : sceneSlug === SALON_TAILOR_SLUG
          ? SALON_TAILOR_NAME
          : (loc?.name ?? "");
  const availableModes = useMemo(
    () => (loc ? allowedTravelModes(getAvailableTravelModes(loc.metadata), ownsCar) : []),
    [loc, ownsCar],
  );
  const origin = locations?.find((location) => location.id === character?.current_location_id);
  const savedPlayerCoordinates =
    character &&
    hasValidCoordinates({
      latitude: character.virtual_latitude,
      longitude: character.virtual_longitude,
    })
      ? { latitude: character.virtual_latitude, longitude: character.virtual_longitude }
      : null;
  const routeOrigin =
    savedPlayerCoordinates ??
    (hasValidCoordinates(origin)
      ? { latitude: origin.latitude, longitude: origin.longitude }
      : null);
  const routeDestination = hasValidCoordinates(loc)
    ? { latitude: loc.latitude, longitude: loc.longitude }
    : null;
  const routeQueryKey = [
    "travelRoute",
    origin?.id,
    loc?.id,
    routeOrigin?.latitude,
    routeOrigin?.longitude,
    routeDestination?.latitude,
    routeDestination?.longitude,
  ] as const;
  const routeQuery = useQuery({
    queryKey: routeQueryKey,
    queryFn: ({ signal }) => {
      if (!routeOrigin || !routeDestination) throw new Error("Mapped coordinates are required.");
      return getDrivingRoute(routeOrigin, routeDestination, signal);
    },
    enabled:
      travelState.status === "selecting_destination" &&
      routeOrigin !== null &&
      routeDestination !== null,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const routeMessage =
    routeQuery.data !== undefined
      ? null
      : !routeOrigin || !routeDestination
        ? "A street route needs mapped coordinates for your current district and destination. The saved travel-time estimate is shown."
        : routeQuery.isFetching
          ? "Calculating a street route…"
          : routeQuery.isError
            ? "A street route could not be calculated. The saved travel-time estimate is shown."
            : null;
  const conditions = travelConditionAdjustment(travelState.mode, gameTime, weather);
  const travelMessage = [routeMessage, conditions.explanation].filter(Boolean).join(" ") || null;
  const isHere = hasAuthoritativeLocationArrival(character?.current_location_id, loc?.id);
  const localGalleryVisit = locationsReady && !loc && slug === artCraftGallery.slug;
  const destinationFrame = useDestinationSceneFrame(isHere || localGalleryVisit);
  const [servicesOpen, setServicesOpen] = useState(false);
  const servicesShownFor = useRef<string | null>(null);
  const hasSceneActivities =
    isStation ||
    sceneSlug === SALON_TAILOR_SLUG ||
    slug === "sports-ground" ||
    slug === EAST_TRANSIT_TERMINAL_SLUG ||
    slug === freedomPark.slug ||
    slug === osunHighCourt.slug ||
    slug === COMMUNITY_EVENT_CENTRE_SLUG ||
    slug === ELECTRONICS_WORLD_SLUG;
  const meetsLevelRequirement = !!character && !!loc && character.level >= loc.level_required;
  const localPlaces = places?.filter((place) => place.location_id === loc?.id) ?? [];
  const hasBankService = localPlaces.some((place) => ["bank", "atm"].includes(place.category));
  const hasShops = localPlaces.some((place) =>
    ["market", "supermarket", "food-market", "electronics", "phone-store", "clothing"].includes(
      place.category,
    ),
  );
  const hasMeals = localPlaces.some((place) => place.meal_price !== null);
  const hasVenueServices =
    hasBankService ||
    hasShops ||
    hasMeals ||
    ["uniosun-main-campus", "youth-arts-centre", "osogbo-high-court"].includes(slug);
  // Open the venue's services once per visit, when the player enters the scene.
  const locationId = loc?.id;
  useEffect(() => {
    if (!isHere) {
      servicesShownFor.current = null;
      return;
    }
    if (!locationId || !hasVenueServices || servicesShownFor.current === locationId) return;
    servicesShownFor.current = locationId;
    setServicesOpen(true);
  }, [isHere, locationId, hasVenueServices]);
  const travel = useGameAction(rpc.travelToLocation, {
    onSuccess: (r) => {
      dispatchTravel({ type: "arrive", estimatedMinutes: r.travel_minutes });
      const gameTime = r.game_time;
      if (gameTime) {
        queryClient.setQueryData(q.character().queryKey, (current) =>
          current
            ? {
                ...current,
                game_time_minute: gameTime.minute,
                game_time_hour: gameTime.hour,
                game_day: gameTime.day,
                game_weekday: gameTime.weekday,
              }
            : current,
        );
      }
      const destinationName =
        isBukaVisit || isSpaVisit || sceneSlug === SALON_TAILOR_SLUG
          ? venueName
          : isStation
            ? ATAOJA_STATION_NAME
            : slug === osunHighCourt.slug
              ? osunHighCourt.name
              : loc &&
                  (slug === specialistHospital.slug ||
                    slug === ELECTRONICS_WORLD_SLUG ||
                    slug === eleganceTechHub.slug)
                ? loc.name
                : slug === veterinaryClinic.slug
                  ? veterinaryClinic.name
                  : r.location;
      toast.success(
        r.first_visit
          ? `Arrived in ${destinationName} · ${r.mode} · −${formatNaira(r.fare)} · +10 XP`
          : `Arrived in ${destinationName} · ${r.mode} · −${formatNaira(r.fare)}`,
      );
    },
    onError: (error) => dispatchTravel({ type: "fail", message: error.message }),
  });
  const eat = useGameAction(rpc.eatAtPlace, {
    onSuccess: (result) =>
      toast.success(
        `${result.venue} · −${formatNaira(result.cost)} · Hunger −${result.hunger_restored} · Happiness +${result.happiness_gained}`,
      ),
  });

  useEffect(() => {
    if (travelStartTimer.current !== null) window.clearTimeout(travelStartTimer.current);
    travelStartTimer.current = null;
    travelPreflight.current = null;
    dispatchTravel({ type: "reset" });
  }, [slug]);

  useEffect(
    () => () => {
      travelPreflight.current = null;
      if (travelStartTimer.current !== null) window.clearTimeout(travelStartTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!loc || !character || loc.type !== "bank" || isHere || travelState.status !== "idle")
      return;
    const mode = availableModes.includes("danfo") ? "danfo" : availableModes[0];
    if (!mode) return;
    const estimate = estimateTrip(mode, loc.travel_fare, loc.travel_minutes);
    dispatchTravel({
      type: "select_destination",
      originId: character?.current_location_id ?? null,
      destinationId: loc.id,
      destinationName: venueName,
      fare: estimate.fare,
      estimatedMinutes: adjustedTripMinutes(estimate.minutes, mode, gameTime),
      mode,
    });
  }, [
    availableModes,
    character,
    character?.current_location_id,
    gameTime,
    isHere,
    loc,
    travelState.status,
    venueName,
  ]);

  useEffect(() => {
    if (
      !isHere ||
      !loc ||
      hardwareDepot ||
      isBukaVisit ||
      isSpaVisit ||
      isStation ||
      isSalonDistrictVisit
    )
      return;
    const target = destinationSceneRoute(loc);
    if (target) void navigate({ ...target, replace: true });
  }, [
    hardwareDepot,
    isHere,
    isBukaVisit,
    isSpaVisit,
    isStation,
    isSalonDistrictVisit,
    loc,
    navigate,
  ]);

  function selectDestination() {
    travelPreflight.current = null;
    if (!loc) return;
    const mode = availableModes.includes("danfo") ? "danfo" : availableModes[0];
    if (!mode) return;
    const estimate = estimateTrip(mode, loc.travel_fare, loc.travel_minutes);
    dispatchTravel({
      type: "select_destination",
      originId: character?.current_location_id ?? null,
      destinationId: loc.id,
      destinationName: venueName,
      fare: estimate.fare,
      estimatedMinutes: adjustedTripMinutes(estimate.minutes, mode, gameTime),
      mode,
    });
  }

  async function startTravel() {
    if (
      travelPreflight.current !== null ||
      travelStartTimer.current !== null ||
      !loc ||
      travelState.status !== "selecting_destination" ||
      travelState.destinationId !== loc.id
    )
      return;
    const validationError = validateTripRequest({
      destinationId: loc.id,
      currentLocationId: character?.current_location_id ?? null,
      mode: travelState.mode,
      availableModes,
      balance: Number(wallet?.balance ?? 0),
      fare: travelState.fare ?? 0,
      ownsCar,
    });
    if (validationError) {
      toast.error(validationError);
      return;
    }
    const check = {};
    travelPreflight.current = check;
    let departing = false;
    try {
      departing = !!character && (await hasConfirmedHomeDeparture(queryClient, character));
    } catch {
      if (travelPreflight.current === check)
        toast.error("Your home status could not be checked. Try again; travel has not started.");
      if (travelPreflight.current === check) travelPreflight.current = null;
      return;
    }
    if (travelPreflight.current !== check) return;
    travelPreflight.current = null;
    if (departing) {
      const departure = requestDepartureFromHome({
        locationId: loc.id,
        mode: travelState.mode,
        ...stationSearch,
        ...(isSalonDistrictVisit && { landmark: SALON_TAILOR_SLUG }),
        ...(isSpaVisit && { landmark: BEAUTY_SPA_ID }),
        ...(isBukaVisit && { landmark: bukaLocation.id }),
        ...(hardwareDepot && { venueSlug: HARDWARE_DEPOT_SLUG }),
      });
      void navigate({ to: "/house" }).catch(() => clearPendingDepartureFromHome(departure));
      return;
    }
    dispatchTravel({ type: "start" });
    travelStartTimer.current = window.setTimeout(
      () => {
        travelStartTimer.current = null;
        travel.mutate({ locationId: loc.id, mode: travelState.mode });
      },
      travelAnimationDurationMs(travelState.estimatedMinutes ?? 1),
    );
    if (loc.type !== "bank" && meetsLevelRequirement && canPreloadVenueInBrowser()) {
      const venue = getLocationVenueDesign(sceneSlug, venueName);
      void preloadVenueModule(sceneSlug, venue, loc.id);
    }
  }

  function changeTravelMode(mode: (typeof availableModes)[number]) {
    travelPreflight.current = null;
    if (!loc) return;
    const estimate = estimateTrip(mode, loc.travel_fare, loc.travel_minutes);
    dispatchTravel({
      type: "set_mode",
      mode,
      fare: estimate.fare,
      estimatedMinutes: adjustedTripMinutes(estimate.minutes, mode, gameTime),
    });
  }

  function cancelDestination() {
    travelPreflight.current = null;
    void queryClient.cancelQueries({ queryKey: routeQueryKey, exact: true });
    dispatchTravel({ type: "cancel" });
  }

  if (isLoading || !character) return <LoadingState />;
  if (localGalleryVisit) {
    return (
      <div ref={destinationFrame} className="destination-scene">
        <h1 className="sr-only">{artCraftGallery.name}</h1>
        <VenueStatusBar name={artCraftGallery.name} />
        <LocationVenueScene
          slug={artCraftGallery.slug}
          locationName={artCraftGallery.name}
          immersive
          localGalleryVisit
        />
      </div>
    );
  }
  if (!loc) return <EmptyState title="District not found" body="That place isn't on the map." />;

  if (
    isHere &&
    !isSpaVisit &&
    !isBukaVisit &&
    !hardwareDepot &&
    !isStation &&
    !isSalonDistrictVisit &&
    destinationSceneRoute(loc)
  )
    return <LoadingState title="Opening your destination" />;

  const destinationName = venueName;

  const mealButtons = localPlaces
    .filter((place) => place.meal_price !== null)
    .map((place) => {
      const price = place.meal_price ?? 0;
      return (
        <Button
          key={place.id}
          variant="plain"
          disabled={eat.isPending || (wallet?.balance ?? 0) < price}
          onClick={() => eat.mutate(place.id)}
        >
          <Utensils />
          {eat.isPending
            ? "Ordering…"
            : (wallet?.balance ?? 0) < price
              ? `Need ${formatNaira(price)}`
              : `Eat at ${place.name} · ${formatNaira(price)}`}
        </Button>
      );
    });

  const venueServices = (
    <>
      {isHere && (
        <nav aria-label={`${loc.name} actions`} className="flex flex-wrap gap-2">
          {hasBankService && (
            <Button asChild variant="plain">
              <Link to="/bank/$slug" params={{ slug }}>
                Enter bank lobby
              </Link>
            </Button>
          )}
          {hasShops && (
            <Button asChild variant="plain">
              <Link to="/market">Browse local shops</Link>
            </Button>
          )}
          {loc.slug === "uniosun-main-campus" && (
            <Button asChild variant="plain">
              <Link to="/education">
                <GraduationCap /> Explore technology courses
              </Link>
            </Button>
          )}
          {loc.slug === RIVERSIDE_FOOD_COURT_SLUG ? (
            <div role="group" aria-label="Food and drinks" className="flex flex-wrap gap-2">
              {mealButtons.length ? (
                mealButtons
              ) : (
                <p className="text-sm text-muted-foreground">
                  {placesPending
                    ? "Loading the menu…"
                    : placesFailed
                      ? "The menu could not be loaded."
                      : "No meals are currently listed for this venue."}
                </p>
              )}
            </div>
          ) : (
            mealButtons
          )}
        </nav>
      )}

      {loc.type !== "bank" && (
        <LocationActivities locationId={loc.id} slug={slug} isHere={isHere} />
      )}
      {slug === "youth-arts-centre" && isHere ? (
        <CityEventParticipation slug={slug} isHere showAvailability />
      ) : (
        <CityEventParticipation slug={slug} isHere={isHere} />
      )}
      <PartyVenuePanel locationId={loc.id} />
    </>
  );

  return (
    <div
      ref={destinationFrame}
      data-venue={isHere ? slug : undefined}
      data-theme={isHere ? parseAppTheme(profile?.app_theme) : undefined}
      className={isHere ? "destination-scene" : "-mx-3 space-y-4 px-3 py-4 md:-mx-4 md:px-4"}
    >
      <h1 className="sr-only">{destinationName}</h1>
      {isHere && runningActivity && (
        <ActionTimerRing
          timer={runningActivity}
          cancelling={cancelActivity.isPending}
          onCancel={() => cancelActivity.mutate()}
        />
      )}
      {isHere && <VenueStatusBar name={destinationName} />}
      {isHere && hasVenueServices && (
        <div className="flex justify-end px-3 pt-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setServicesOpen(true)}>
            Activities
          </Button>
        </div>
      )}
      {isHere ? (
        <LocationVenueScene
          key={`${loc.id}:${sceneSlug}`}
          slug={sceneSlug}
          locationName={destinationName}
          locationId={loc.id}
          immersive
          {...(hasSceneActivities && {
            onOpenActivities: () => setServicesOpen(true),
          })}
          {...(slug === RIVERSIDE_FOOD_COURT_SLUG && {
            onOpenFoodMenu: () => setServicesOpen(true),
          })}
          {...(slug === "youth-arts-centre" && {
            onOpenEvents: () => setServicesOpen(true),
          })}
        />
      ) : (
        <section className="game-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-lg font-bold">{destinationName}</p>
            <p className="text-sm text-muted-foreground">
              {isSpaVisit || isBukaVisit ? "Olaiya Junction" : loc.tagline}
            </p>
          </div>
          {!meetsLevelRequirement ? (
            <p className="travel-state-error" role="status">
              Reach level {loc.level_required} to unlock this destination.
            </p>
          ) : availableModes.length === 0 ? (
            <p className="travel-state-error" role="status">
              Travel options have not been configured for this destination yet.
            </p>
          ) : (
            <Button
              variant="default"
              className={travelState.status === "idle" ? undefined : "hidden"}
              onClick={selectDestination}
              disabled={travel.isPending}
            >
              Choose destination
            </Button>
          )}
          {meetsLevelRequirement &&
            !ownsCar &&
            !!loc &&
            getAvailableTravelModes(loc.metadata).includes("car") && (
              <p className="text-sm text-muted-foreground" role="status">
                {CAR_OWNERSHIP_HINT}
              </p>
            )}
        </section>
      )}

      {!isHere && travelState.status !== "idle" && (
        <TravelPanel
          state={travelState}
          currentBalance={wallet?.balance ?? 0}
          originName={origin?.name ?? "Current player position"}
          isPending={travel.isPending}
          isRouteLoading={routeQuery.isFetching}
          route={routeQuery.data ?? null}
          routeMessage={travelMessage}
          onSelect={selectDestination}
          availableModes={availableModes}
          onModeChange={changeTravelMode}
          onStart={startTravel}
          onCancel={cancelDestination}
          onReset={() => {
            travelPreflight.current = null;
            dispatchTravel({ type: "reset" });
          }}
        />
      )}

      {!isHere && <div className="space-y-4">{venueServices}</div>}
      {isHere && (
        <VenueServicesSheet
          open={servicesOpen}
          onOpenChange={setServicesOpen}
          title={destinationName}
        >
          {venueServices}
          {!hasVenueServices && (
            <p className="text-sm text-muted-foreground">No activities here yet.</p>
          )}
        </VenueServicesSheet>
      )}
    </div>
  );
}
