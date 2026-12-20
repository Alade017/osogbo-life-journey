import { bukaDestination, bukaLocation } from "@/game/buka-compound";
import { artCraftGallery } from "@/game/art-craft-gallery";
import { ataojaArrivalSearch } from "@/game/ataoja-station";
import { SALON_TAILOR_DISTRICT, SALON_TAILOR_SLUG } from "@/game/salon-tailor";
import { BEAUTY_SPA_DISTRICT, BEAUTY_SPA_ID, beautySpaDestination } from "@/game/beauty-spa";
import { transportPreference } from "@/lib/transport-park";
import "@/components/map/map-compact.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudOff, MapPinned } from "lucide-react";
import { toast } from "sonner";
import {
  MapCanvas,
  type MapBillboardMarker,
  type MapSearchTarget,
} from "@/components/map/MapCanvas";
import type { NeighborhoodLandmarkSpec } from "@/data/neighborhoodLocations";
import { useMapTravelController } from "@/components/map/use-map-travel-controller";
import { MapTravelSelector } from "@/components/map/MapTravelSelector";
import { MapBillboardCampaignDialog } from "@/components/game/CityBillboards";
import { OsunStateOverview } from "@/components/map/OsunStateOverview";
import {
  MAP_LANDMARK_LOCATION_SLUG,
  resolveWorkplaceLandmark,
} from "@/components/map/map-location-links";
import townData from "@/data/osogbo-town.json";
import { q, rpc } from "@/lib/game";
import { INITIAL_GAME_TIME, gameTimeFromCharacter } from "@/lib/game-time";
import { useWorldClock } from "@/hooks/use-world-clock";
import {
  requestMapPlaceAction,
  requestMapTimedCommand,
  getPendingMapActionKey,
  clearPendingMapActionKey,
  requestAvailableMapLandmarks,
} from "@/lib/map-api";
import type { PlaceActionResult } from "@/components/map/PlaceActionMenu";
import { parsePlaceTimer } from "@/lib/map-place-timer";
import { useCityEvents } from "@/hooks/use-city-events";
import {
  DISTRICT_BILLBOARD_ROTATION_MS,
  getBillboardLandmarkId,
  getCurrentMapBillboards,
  isCurrentAdvertisement,
  playerCampaignAsAdvertisement,
  type CurrentMapBillboard,
} from "@/lib/map-billboard-map";
import type { MapDistrict, MapLandmark } from "@/components/map/map-types";
import "@/components/map/map-ui.css";
import "@/components/map/map-hud.css";
import "@/components/map/neighborhood-city-map.css";
import "@/components/map/map-explorer.css";

const townLandmarks = townData.landmarks as (MapLandmark & { districtId: string })[];
const districts = townData.districts.map((district) => ({
  ...district,
  landmarks: townLandmarks.filter((landmark) => landmark.districtId === district.id),
})) as unknown as MapDistrict[];
const landmarks = districts.flatMap((district) =>
  district.landmarks.map((landmark) => ({ ...landmark, district })),
);
const quickTravelLandmarkDetails: Record<
  string,
  { districtId: string; label: string; category: MapLandmark["category"] }
> = {
  "olaiya-junction": {
    districtId: "olaiya",
    label: "Olaiya Junction",
    category: "junction",
  },
  "oja-oba-market": {
    districtId: "oja-oba",
    label: "Oja-Oba Market",
    category: "market",
  },
};

function getQuickTravelLandmark(id: string) {
  const details = quickTravelLandmarkDetails[id];
  if (!details) return null;
  const district = districts.find((item) => item.id === details.districtId);
  const reference = district?.landmarks[0] ?? landmarks[0];
  if (!district || !reference) return null;
  return {
    ...reference,
    id,
    label: details.label,
    category: details.category,
    verify: true,
    actions: [],
    district,
  };
}

export function CityMapDashboard(
  _props: { money?: number; mood?: string; nextRentDueAt?: string } = {},
) {
  const [searchTarget, setSearchTarget] = useState<MapSearchTarget | null>(null);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" && !navigator.onLine);
  const [actionError, setActionError] = useState("");
  const [placeActionResult, setPlaceActionResult] = useState<PlaceActionResult | null>(null);
  const [selectedBillboard, setSelectedBillboard] = useState<CurrentMapBillboard | null>(null);
  const [billboardNow, setBillboardNow] = useState(() => Date.now());
  const [mapLevel, setMapLevel] = useState<"town" | "state">("town");
  const [selectedTownId, setSelectedTownId] = useState("osogbo");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mapHref = useLocation({ select: (location) => location.href });
  const preferredTransport = transportPreference(mapHref);
  useEffect(() => {
    if (preferredTransport) {
      setMapLevel("town");
    }
  }, [preferredTransport]);
  const requestedBillboardId = new URLSearchParams(mapHref.split("?")[1]?.split("#")[0] ?? "").get(
    "billboard",
  );
  const requestedWorkplace = new URLSearchParams(mapHref.split("?")[1]?.split("#")[0] ?? "").get(
    "workplace",
  );
  const handledWorkplace = useRef<string | null>(null);
  const [workplaceNotice, setWorkplaceNotice] = useState("");
  const focusedBillboardId = useRef<string | null>(null);
  const character = useQuery(q.character());
  // A timed venue activity the player started and has not finished or cancelled yet.
  const placeTimer = useMemo(
    () => parsePlaceTimer(character.data?.map_timed_action),
    [character.data?.map_timed_action],
  );
  const wallet = useQuery(q.wallet());
  const worldClock = useWorldClock();
  const cityEvents = useCityEvents();
  const locations = useQuery(q.locations());
  const availableLandmarks = useQuery({
    queryKey: ["mapAvailableLandmarks"],
    queryFn: requestAvailableMapLandmarks,
    staleTime: 60_000,
    enabled: !offline,
  });
  const galleryHasMapTravel = availableLandmarks.data?.includes(artCraftGallery.slug);
  const hasSalonDistrict = locations.data?.some(
    (location) => location.slug === SALON_TAILOR_DISTRICT,
  );
  const hasNativeSalonDestination = locations.data?.some(
    (location) => location.slug === SALON_TAILOR_SLUG,
  );
  const availablePlaceIds = useMemo(() => {
    const ids = availableLandmarks.data ?? [];
    const withGallery = galleryHasMapTravel ? ids : [...ids, artCraftGallery.slug];
    return availableLandmarks.isSuccess &&
      hasSalonDistrict &&
      !hasNativeSalonDestination &&
      !ids.includes(SALON_TAILOR_SLUG)
      ? [...withGallery, SALON_TAILOR_SLUG]
      : withGallery;
  }, [
    availableLandmarks.data,
    availableLandmarks.isSuccess,
    galleryHasMapTravel,
    hasSalonDistrict,
    hasNativeSalonDestination,
  ]);
  const canVisitBeautySpa =
    !offline && Boolean(locations.data?.some(({ slug }) => slug === BEAUTY_SPA_DISTRICT));
  const canVisitBuka =
    !offline && Boolean(locations.data?.some(({ slug }) => slug === bukaLocation.district));
  const availableLandmarkIds = useMemo(() => {
    const local = [
      ...(canVisitBeautySpa ? [BEAUTY_SPA_ID] : []),
      ...(canVisitBuka ? [bukaLocation.id] : []),
    ];
    return [...new Set([...availablePlaceIds, ...local])];
  }, [availablePlaceIds, canVisitBeautySpa, canVisitBuka]);
  const currentLocation = locations.data?.find(
    (row) => row.id === character.data?.current_location_id,
  );
  const travelController = useMapTravelController<MapLandmark & { district: MapDistrict }>({
    character: character.data,
    queryClient,
    navigate,
  });
  const selectedLandmark = travelController.state.landmark;
  const selectedDestinationSlug = selectedLandmark
    ? MAP_LANDMARK_LOCATION_SLUG[selectedLandmark.id]
    : null;
  const selectedDestination = selectedDestinationSlug
    ? (locations.data?.find((row) => row.slug === selectedDestinationSlug) ?? null)
    : null;
  const currentMapPlace = currentLocation
    ? townData.landmarks.find(
        (place) => MAP_LANDMARK_LOCATION_SLUG[place.id] === currentLocation.slug,
      )
    : null;
  const billboards = useQuery(q.billboards());
  const advertisements = useQuery(q.advertisements());
  const stationArrival =
    selectedDestination &&
    character.data &&
    selectedDestination.id === character.data.current_location_id &&
    !character.data.inside_home_property_id
      ? ataojaArrivalSearch(selectedDestination.slug, selectedLandmark?.id)
      : undefined;
  const playerAdvertisements = useQuery(q.playerAdvertisements());
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(
      () => setBillboardNow(Date.now()),
      DISTRICT_BILLBOARD_ROTATION_MS,
    );
    return () => window.clearInterval(timer);
  }, []);
  const activeMapBillboards = useMemo(
    () =>
      getCurrentMapBillboards(
        billboards.data ?? [],
        advertisements.data ?? [],
        playerAdvertisements.data ?? [],
        locations.data ?? [],
        billboardNow,
      ),
    [advertisements.data, billboardNow, billboards.data, locations.data, playerAdvertisements.data],
  );
  const billboardMarkers: MapBillboardMarker[] = activeMapBillboards.map((entry) => ({
    districtId: entry.districtId,
    advertiserName: entry.advertisement.advertiser_name,
    title: entry.advertisement.title,
    imageUrl: entry.advertisement.creative_image_url,
  }));
  useEffect(() => {
    if (
      !requestedBillboardId ||
      !billboards.data ||
      !locations.data ||
      !advertisements.data ||
      !playerAdvertisements.data
    )
      return;
    if (focusedBillboardId.current === requestedBillboardId) return;
    const board = billboards.data.find((item) => item.id === requestedBillboardId);
    if (!board) return;
    const landmarkId = getBillboardLandmarkId(board.location_id, locations.data);
    if (!landmarkId) return;
    focusedBillboardId.current = requestedBillboardId;
    setMapLevel("town");
    setSearchTarget({ id: landmarkId, kind: "landmark" });
    const campaign = [
      ...advertisements.data,
      ...playerAdvertisements.data.map(playerCampaignAsAdvertisement),
    ].find((ad) => ad.billboard_id === board.id && isCurrentAdvertisement(ad, Date.now()));
    setSelectedBillboard(
      campaign ? { landmarkId, count: 1, billboard: board, advertisement: campaign } : null,
    );
  }, [
    requestedBillboardId,
    billboards.data,
    locations.data,
    advertisements.data,
    playerAdvertisements.data,
  ]);
  const landmarkEvent = cityEvents.isError
    ? undefined
    : cityEvents.data?.events.find(
        (event) => event.status === "active" && event.landmarkId === selectedLandmark?.id,
      );
  const apply = useMutation({
    mutationFn: (id: string) => rpc.selectJob(id),
    onSuccess: async () => {
      setActionError("");
      await queryClient.invalidateQueries({ queryKey: ["character"] });
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (e) => setActionError(e.message),
  });
  const runPlaceAction = useMutation({
    mutationFn: ({
      landmarkId,
      actionId,
      requestId,
      accountId,
      characterId,
    }: {
      landmarkId: string;
      actionId: string;
      requestId: string;
      accountId: string;
      characterId: string;
    }) => requestMapPlaceAction(landmarkId, actionId, requestId, accountId),
    onSuccess: async (result, variables) => {
      // A timed activity has no result until its timer ends; the timer itself appears from the character.
      setPlaceActionResult(result.status === "started" ? null : result);
      setActionError("");
      clearPendingMapActionKey(
        variables.accountId,
        variables.characterId,
        variables.landmarkId,
        variables.actionId,
        variables.requestId,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["character"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet"] }),
        queryClient.invalidateQueries({ queryKey: ["worldClock"] }),
        queryClient.invalidateQueries({ queryKey: ["mapLandmarkDetails", variables.landmarkId] }),
      ]);
      window.dispatchEvent(new Event("osogbo:server-state-changed"));
    },
    onError: (error, variables) => {
      const messages: Record<string, string> = {
        NOT_AT_PLACE: "Travel here before starting this activity.",
        PLACE_CLOSED: "This place is closed right now.",
        INSUFFICIENT_FUNDS: "You do not have enough money for this activity.",
        REQUIREMENT_NOT_MET: "Meet this activity's requirement before trying again.",
        COOLDOWN: "Wait a little before repeating that activity.",
        ACTIVE_ACTION: "Finish or cancel your running activity first.",
      };
      setActionError(
        messages[error.message] ?? "The activity could not be completed. Please retry.",
      );
      if (error.message === "PLACE_CLOSED") {
        void queryClient.invalidateQueries({
          queryKey: ["mapLandmarkDetails", variables.landmarkId],
        });
      }
    },
  });
  // Finishes or cancels the running timed activity. The server applies effects only on finish.
  const timedCommand = useMutation({
    mutationFn: ({ command, accountId }: { command: "complete" | "cancel"; accountId: string }) =>
      requestMapTimedCommand(command, accountId),
    onSuccess: async (result) => {
      if (result.status === "complete") {
        setPlaceActionResult(result);
        setActionError("");
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["character"] }),
        queryClient.invalidateQueries({ queryKey: ["wallet"] }),
        queryClient.invalidateQueries({ queryKey: ["worldClock"] }),
      ]);
      if (result.status === "complete")
        window.dispatchEvent(new Event("osogbo:server-state-changed"));
    },
    onError: (error) => {
      if (error.message === "NO_ACTIVE_ACTION") return;
      setActionError(
        error.message === "INSUFFICIENT_FUNDS"
          ? "You do not have enough money to finish this activity. Cancel it instead."
          : "The activity could not be finished. Please retry.",
      );
    },
  });
  const completeTimedAction = timedCommand.mutate;
  const timedAccountId = character.data?.user_id;
  const timerEndsAt = placeTimer?.ends_at;
  // When a timed activity's time is up, ask the server to apply it. Polls until it is complete.
  useEffect(() => {
    if (!timerEndsAt || !timedAccountId) return;
    const id = window.setInterval(() => {
      if (Date.now() >= Date.parse(timerEndsAt)) {
        completeTimedAction({ command: "complete", accountId: timedAccountId });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerEndsAt, timedAccountId, completeTimedAction]);

  const [directEntry, setDirectEntry] = useState<{
    landmarkId: string;
    label: string;
    go: () => void;
  } | null>(null);
  const closeTravelController = travelController.close;
  const closeTravelSelector = useCallback(() => {
    setDirectEntry(null);
    closeTravelController();
  }, [closeTravelController]);
  const selectDestination = travelController.select;
  const selectPreferredMode = travelController.selectMode;
  const setDestinationTab = travelController.setTab;
  const onLandmark = useCallback(
    (id: string) => {
      // Every tapped place opens its bottom sheet. Places you enter without travelling (Buka, the
      // beauty spa, the art gallery, Salon Tailor) open an Enter-only sheet. Places that cannot be
      // reached yet open the travel sheet, which explains why.
      const direct: { go: () => void } | null =
        id === bukaLocation.id && canVisitBuka
          ? { go: () => void navigate(bukaDestination()) }
          : id === BEAUTY_SPA_ID && canVisitBeautySpa
            ? { go: () => void navigate(beautySpaDestination()) }
            : id === artCraftGallery.slug && !galleryHasMapTravel
              ? {
                  go: () =>
                    void navigate({
                      to: "/location/$slug",
                      params: { slug: artCraftGallery.slug },
                    }),
                }
              : id === SALON_TAILOR_SLUG &&
                  availablePlaceIds.includes(id) &&
                  !availableLandmarks.data?.includes(id)
                ? {
                    go: () =>
                      void navigate({
                        to: "/location/$slug",
                        params: { slug: SALON_TAILOR_DISTRICT },
                        search: { landmark: SALON_TAILOR_SLUG },
                      }),
                  }
                : null;

      const found = landmarks.find((item) => item.id === id) ?? getQuickTravelLandmark(id);

      if (found) {
        setDirectEntry(
          direct ? { landmarkId: id, label: `Enter ${found.label}`, go: direct.go } : null,
        );
        selectDestination(found);
        if (preferredTransport) selectPreferredMode(preferredTransport);
        setActionError("");
        setPlaceActionResult(null);
      }
    },
    [
      availableLandmarks.data,
      galleryHasMapTravel,
      availablePlaceIds,
      canVisitBeautySpa,
      canVisitBuka,
      navigate,
      selectDestination,
      preferredTransport,
      selectPreferredMode,
    ],
  );
  useEffect(() => {
    if (!requestedWorkplace) {
      handledWorkplace.current = null;
      setWorkplaceNotice("");
      return;
    }
    if (
      handledWorkplace.current === requestedWorkplace ||
      travelController.busy ||
      travelController.arrivalConfirmed
    )
      return;
    setWorkplaceNotice("");
    if (offline || locations.isError || availableLandmarks.isError) return;
    if (!locations.data || !availableLandmarks.data) return;
    const destination = locations.data.find((location) => location.slug === requestedWorkplace);
    const landmark = destination
      ? resolveWorkplaceLandmark(requestedWorkplace, landmarks, availableLandmarks.data)
      : null;
    handledWorkplace.current = requestedWorkplace;
    setMapLevel("town");
    if (!landmark) {
      closeTravelSelector();
      setWorkplaceNotice(
        "This workplace has no uniquely available map marker. Choose its destination details to plan travel.",
      );
      return;
    }
    setWorkplaceNotice("");
    setSearchTarget({ id: landmark.id, kind: "landmark" });
    onLandmark(landmark.id);
    setDestinationTab("travel");
  }, [
    requestedWorkplace,
    offline,
    locations.data,
    locations.isError,
    availableLandmarks.data,
    availableLandmarks.isError,
    travelController.busy,
    travelController.arrivalConfirmed,
    closeTravelSelector,
    onLandmark,
    setDestinationTab,
  ]);
  const deepLinkedLandmark = useRef<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const landmarkId = params.get("landmark");
    if (!landmarkId || params.get("details") !== "1" || deepLinkedLandmark.current === landmarkId)
      return;
    if (landmarkId === BEAUTY_SPA_ID || landmarkId === bukaLocation.id) {
      if (landmarkId === BEAUTY_SPA_ID ? canVisitBeautySpa : canVisitBuka) {
        deepLinkedLandmark.current = landmarkId;
        onLandmark(landmarkId);
      }
      return;
    }
    if (!availableLandmarks.data?.includes(landmarkId)) return;
    deepLinkedLandmark.current = landmarkId;
    onLandmark(landmarkId);
    setDestinationTab("details");
    params.delete("landmark");
    params.delete("details");
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      query ? "?" + query : window.location.pathname,
    );
  }, [availableLandmarks.data, canVisitBeautySpa, canVisitBuka, onLandmark, setDestinationTab]);
  const effectivePocketBalance = useMemo(() => {
    if (typeof wallet.data?.balance === "number") return wallet.data.balance;
    return 0;
  }, [wallet.data?.balance]);

  return (
    <section className="city-map-dashboard is-world-map map-experience" aria-label="Osun Life map">
      <header className="map-hud map-hud-minimal">
        <div className="map-hud-actions">
          <button
            className="map-level-toggle"
            type="button"
            onClick={() => setMapLevel((level) => (level === "town" ? "state" : "town"))}
          >
            <MapPinned size={16} aria-hidden="true" />
            {mapLevel === "town" ? "Explore Osun" : "Osogbo map"}
          </button>
        </div>
      </header>
      {offline && (
        <div role="status" className="map-offline-banner">
          <CloudOff size={16} />
          Offline. Showing your last saved map.
        </div>
      )}
      {!offline && availableLandmarks.isError && (
        <div role="alert" className="map-housing-message">
          Places could not be loaded. Reconnect to browse the town.
        </div>
      )}
      {requestedWorkplace &&
        (workplaceNotice || offline || locations.isError || availableLandmarks.isError) && (
          <div role="status" className="map-housing-message">
            <p>
              {workplaceNotice ||
                "Workplace routing is unavailable while destination data cannot be loaded."}
            </p>
            {locations.data?.some((location) => location.slug === requestedWorkplace) && (
              <button
                type="button"
                onClick={() =>
                  void navigate({ to: "/location/$slug", params: { slug: requestedWorkplace } })
                }
              >
                Open workplace destination
              </button>
            )}
          </div>
        )}
      {mapLevel === "town" ? (
        <div className="ncm-layout-grid">
          <div className="ncm-3d-companion">
            <div className="ncm-3d-companion-bar">
              <div>
                <strong>Osogbo</strong> <span>Choose a destination</span>
              </div>
              <button
                type="button"
                className="ncm-3d-expand-btn"
                onClick={() => void navigate({ to: "/neighborhood" })}
              >
                Current neighbourhood
              </button>
            </div>
            <MapCanvas
              selectedLandmarkId={selectedLandmark?.id ?? null}
              travelMode={travelController.state.mode}
              travelPending={travelController.state.phase === "submitting"}
              playerLocation={
                currentMapPlace
                  ? {
                      landmarkId: currentMapPlace.id,
                      x: currentMapPlace.grid.x,
                      y: currentMapPlace.grid.z,
                      label: "You are here",
                    }
                  : null
              }
              availableLandmarkIds={availableLandmarkIds}
              onSelectLandmark={onLandmark}
              searchTarget={searchTarget}
              billboardMarkers={billboardMarkers}
            />
          </div>
        </div>
      ) : (
        <OsunStateOverview
          selectedTownId={selectedTownId}
          onSelectTown={setSelectedTownId}
          onOpenOsogbo={() => setMapLevel("town")}
        />
      )}
      <MapBillboardCampaignDialog
        campaign={selectedBillboard}
        onClose={() => setSelectedBillboard(null)}
      />
      {mapLevel === "town" && selectedLandmark && (
        <MapTravelSelector
          open
          available={availableLandmarkIds.includes(selectedLandmark.id)}
          landmark={selectedLandmark}
          districtName={selectedLandmark.district.name}
          accountId={character.data?.user_id}
          characterId={character.data?.id}
          destination={selectedDestination}
          isLoadingDestination={locations.isLoading}
          destinationLoadError={locations.isError}
          onRetryDestination={() => void locations.refetch()}
          originName={currentLocation?.name ?? "Current location"}
          currentLocationId={character.data?.current_location_id ?? null}
          characterLevel={character.data?.level ?? null}
          walletBalance={wallet.data?.balance ?? null}
          walletLoading={wallet.isLoading}
          onRetryWallet={() => void wallet.refetch()}
          gameTime={
            worldClock.data ??
            (character.data ? gameTimeFromCharacter(character.data) : INITIAL_GAME_TIME)
          }
          offline={offline}
          state={travelController.state}
          onTabChange={travelController.setTab}
          onModeChange={travelController.selectMode}
          onConfirm={(mode) => {
            if (selectedDestination) void travelController.confirm(selectedDestination.id, mode);
          }}
          onCancel={closeTravelSelector}
          onRetryArrival={() => void travelController.retryArrival()}
          directEntry={
            directEntry && selectedLandmark?.id === directEntry.landmarkId
              ? { label: directEntry.label, onEnter: directEntry.go }
              : null
          }
          onEnterVenue={
            stationArrival && selectedDestination
              ? () =>
                  void navigate({
                    to: "/location/$slug",
                    params: { slug: selectedDestination.slug },
                    search: stationArrival,
                  })
              : undefined
          }
          detailsProps={{
            description:
              selectedLandmark.category === "worship" && !selectedDestinationSlug
                ? "This map marker is informational and is not an in-game destination."
                : `${selectedLandmark.category[0]!.toUpperCase()}${selectedLandmark.category.slice(1)} destination in ${selectedLandmark.district.name}.`,
            locationName: selectedLandmark.district.name,
            event: landmarkEvent
              ? { label: landmarkEvent.title, endsAt: landmarkEvent.endsAt }
              : null,
            onApply: (id) => apply.mutate(id),
            pending: apply.isPending,
            error: actionError,
            onRunPlaceAction: (actionId) => {
              const accountId = character.data?.user_id,
                characterId = character.data?.id;
              if (!accountId || !characterId) {
                setActionError("Player details are not ready. Reopen this place and try again.");
                return;
              }
              const requestId = getPendingMapActionKey(
                accountId,
                characterId,
                selectedLandmark.id,
                actionId,
              );
              runPlaceAction.mutate({
                accountId,
                characterId,
                landmarkId: selectedLandmark.id,
                actionId,
                requestId,
              });
            },
            actionPending: runPlaceAction.isPending,
            actionResult: placeActionResult,
            placeTimer,
            onCancelPlaceTimer: () => {
              const accountId = character.data?.user_id;
              if (accountId) timedCommand.mutate({ command: "cancel", accountId });
            },
            cancelPlaceTimerPending:
              timedCommand.isPending && timedCommand.variables?.command === "cancel",
          }}
        />
      )}
    </section>
  );
}
