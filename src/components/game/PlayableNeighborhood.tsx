import { activeCompoundActivity, compoundActionTargets, compoundActivityPoses, isCompoundActivity, nearestCompoundAction, type CompoundActivity } from "@/game/compound-nearby-actions";
import { getShowroomModels } from "@/data/showroom-models";
import { compoundStreetExit } from "@/game/residential-compound-placement";
import { residentialHomePresentation } from "@/game/residential-compound";
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ActiveGoalSummary } from "@/components/game/ActiveGoalSummary";
import { PlayerMovementControls } from "@/components/game/PlayerMovementControls";
import { HomeLink } from "@/components/game/HomeLink";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  DoorOpen,
  Home,
  Landmark,
  Layers,
  Target,
  WifiOff,
  Wifi,
  MessageCircle,
  Handshake,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  beginTransition,
  completeTransitionStep,
  currentTransitionKind,
  endTransition,
  useOutsideTransition,
} from "@/lib/outside-transition";
import { PhoneBankApp } from "@/components/game/phone/PhoneBankApp";
import { LocationVenueScene } from "@/components/game/LocationVenueScene";
import { WorldLoadingIndicator } from "@/components/game/WorldLoadingIndicator";
import { neighbourhoodLoadingStage } from "@/components/game/neighbourhood-loading";
import { NeighborhoodZoneModal } from "@/components/game/NeighborhoodZoneModal";
import { FeatureTravelPanel } from "@/components/game/FeatureTravelPanel";
import { neighborhoodNpcSpawnPoint, neighborhoodNpcDestinationPoint } from "@/game/neighborhood-npc-layout";
import { neighborhoodBuildingFootprint, neighborhoodObstacleFootprint } from "@/game/neighborhood-geometry";
import { GROUND_ARRIVE_DISTANCE } from "@/game/ground-intent";
import { atCareerEntrance } from "@/game/career-workplace-arrival";
import { commuteNotice } from "@/game/commute-notice";
import "./commute-banner.css";
import { joinNeighborhood, type NeighborhoodRoom } from "@/lib/multiplayer-service";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { supabase } from "@/integrations/supabase/client";
import { OWNED_VEHICLES_QUERY_KEY, ownedVehicleModelIds } from "@/lib/vehicle-service";
import { canonicalHomeOptions } from "@/lib/living-cost-service";
import { useGameTime } from "@/components/game/GameTimeProvider";
import { useWorldClock } from "@/hooks/use-world-clock";
import type { NetworkPlayerSnapshot } from "@/game/multiplayer-state";
import { avatarAnimationForActivity } from "@/game/character-animation";
import { publicWornEquipment } from "@/game/wearable-outfits";
import {
  neighborhoodAreaForSlug,
  neighborhoodSceneBounds,
  nearestInteraction,
  toScene,
  toWorld,
  type NeighborhoodNpcView,
  type WorldPoint,
} from "@/game/neighborhood-model";
import { COMMUTE_ARRIVAL_PX, COMMUTE_STALL_TICKS, commuteIntent, planCommuteRoute } from "@/game/commute-route";
import {
  nearbyActionsFor,
  type NearbyActionId,
  type NearbySceneActions,
} from "@/game/nearby-actions";
import { scenePointToThreeXZ } from "@/data/neighborhoodLocations";
import { consumeNeighborhoodNavigation, publishLivePlayerPose } from "@/store/neighborhoodNavSync";
import {
  findInteractableZone,
  findZoneNpc,
  NEIGHBORHOOD_ZONE_NPCS,
  nearestInteractableZone,
  nearestZoneNpc,
  type InteractableZoneSpec,
  type ZoneNpcSpec,
} from "@/game/neighborhood-interactions";
import {
  closeZoneInteraction,
  effectiveNeedsFromCharacter,
  initialNeighborhoodState,
  neighborhoodReducer,
  openZoneInteraction,
  recordNpcChatAction,
  setHoveredZoneId,
  setPendingZoneId,
} from "@/store/neighborhoodSlice";
import { isPlayableDistrict, playableDistrictForLocation } from "@/game/playable-district";
import type { NeighborhoodPlayerView, NeighborhoodSceneHandle } from "@/game/neighborhood-types";
import type { MovementDirection } from "@/lib/player-movement";
import {
  NPC_CATALOG,
  npcActivityAt,
  npcFromSavedDefinition,
  socialActionsFor,
  type SocialAction,
} from "@/lib/npc-simulation";
import {
  getLocationVenueDesign,
  hasBuildingVenueInterior,
  hasLocationVenueDesign,
} from "@/lib/location-venue-designs";
import { preloadVenueModule } from "@/components/game/venue-preloader";
import { canPreloadVenueInBrowser } from "@/lib/venue-preload-policy";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import { JobsPage } from "@/routes/_authenticated/_game/jobs";
import { MarketPage } from "@/routes/_authenticated/_game/market";
import { NEIGHBORHOOD_CAMERA } from "@/components/3d/world-theme";
import "@/components/game/neighborhood.css";

const R3FNeighborhoodSurface = lazy(() =>
  import("./R3FNeighborhoodSurface").then((module) => ({ default: module.R3FNeighborhoodSurface })),
);
const BUSINESS_PLACE_CATEGORIES = new Set([
  "market",
  "supermarket",
  "food-market",
  "electronics",
  "phone-store",
  "clothing",
]);

type ConnectionState = "loading" | "connecting" | "connected" | "unavailable" | "wrong-area";
type InteractionPanel = "business" | "work" | "npc";
type BusinessView = "actions" | "interior" | "shops" | "bank";
const NEIGHBORHOOD_JOIN_TIMEOUT_MS = 15_000;
const NEIGHBORHOOD_STATE_TIMEOUT_MS = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function connectionErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message
      .replace(/Bearer\s+[^\s]+/gi, "Bearer [redacted]")
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180) || "The game server did not complete the connection."
  );
}

function playerViewsFromRoom(room: NeighborhoodRoom): NeighborhoodPlayerView[] | null {
  // joinOrCreate may resolve before the first authoritative state message.
  if (!room.state?.players || typeof room.state.players.forEach !== "function") return null;
  const players: NeighborhoodPlayerView[] = [];
  room.state.players.forEach((player: NetworkPlayerSnapshot, sessionId: string) => {
    players.push({
      sessionId,
      characterId: player.characterId,
      name: player.name,
      gender: player.gender,
      appearance: player.appearance,
      equipment: player.equipment,
      x: player.x,
      y: player.y,
      facing: player.facing,
    });
  });
  return players;
}

function useNeighborhoodConnection(
  locationId: string | undefined,
  slug: string | undefined,
  locationIsPlayable: boolean,
  attempt: number,
  setAttempt: (update: (attempt: number) => number) => void,
  onCommuteState: (message: unknown) => void,
) {
  const commuteHandler = useRef(onCommuteState);
  commuteHandler.current = onCommuteState;
  const [connectionState, setConnectionState] = useState<ConnectionState>("loading");
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [players, setPlayers] = useState<NeighborhoodPlayerView[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [roomLocationId, setRoomLocationId] = useState<string | null>(null);
  const roomRef = useRef<NeighborhoodRoom | null>(null);

  useEffect(() => {
    setPlayers([]);
    setSessionId(null);
    setRoomLocationId(null);
    if (!locationId || !slug) {
      setConnectionState("unavailable");
      return;
    }
    if (!locationIsPlayable || !isPlayableDistrict(slug)) {
      setConnectionState("wrong-area");
      setPlayers([]);
      setSessionId(null);
      return;
    }

    let active = true;
    let joinTimedOut = false;
    let roomEnded = false;
    let joinedRoom: NeighborhoodRoom | null = null;
    let joinTimeout = 0;
    let stateTimeout = 0;
    let retryTimeout = 0;
    const scheduleRetry = () => {
      if (!active || retryTimeout) return;
      const delay = Math.min(30_000, 1_500 * 2 ** Math.min(attempt, 4));
      retryTimeout = window.setTimeout(() => {
        retryTimeout = 0;
        if (active) setAttempt((current) => current + 1);
      }, delay);
    };
    setConnectionError(null);
    setConnectionState("connecting");

    joinTimeout = window.setTimeout(() => {
      if (!active) return;
      joinTimedOut = true;
      setConnectionError("The server did not accept the neighbourhood join within 15 seconds.");
      setConnectionState("unavailable");
      scheduleRetry();
    }, NEIGHBORHOOD_JOIN_TIMEOUT_MS);

    void joinNeighborhood(locationId)
      .then((room) => {
        window.clearTimeout(joinTimeout);
        if (!active || joinTimedOut) {
          void room
            .leave()
            .catch((error: unknown) =>
              console.error("Could not close the neighborhood room.", error),
            );
          return;
        }
        joinedRoom = room;
        roomRef.current = room;
        room.onMessage("commute-state", (message: unknown) => commuteHandler.current(message));
        setSessionId(room.sessionId);
        setRoomLocationId(locationId);
        const publish = () => {
          if (!active) return;
          const snapshot = playerViewsFromRoom(room);
          if (!snapshot || roomEnded || !snapshot.some((player) => player.sessionId === room.sessionId)) return false;
          window.clearTimeout(stateTimeout);
          setPlayers(snapshot);
          setConnectionError(null);
          setConnectionState("connected");
          return true;
        };
        room.onStateChange(publish);
        room.onLeave(() => {
          if (!active || roomEnded) return;
          roomEnded = true;
          window.clearTimeout(stateTimeout);
          roomRef.current = null;
          joinedRoom = null;
          setPlayers([]);
          setConnectionError("The game server closed the connection. Reconnecting…");
          setConnectionState("unavailable");
          scheduleRetry();
        });
        if (!publish()) {
          stateTimeout = window.setTimeout(() => {
            if (!active || roomEnded) return;
            roomEnded = true;
            roomRef.current = null;
            joinedRoom = null;
            setConnectionError(
              "The room connected but did not send its initial player state within 10 seconds.",
            );
            setConnectionState("unavailable");
            scheduleRetry();
            void room
              .leave()
              .catch((error: unknown) =>
                console.error("Could not close the neighborhood room.", error),
              );
          }, NEIGHBORHOOD_STATE_TIMEOUT_MS);
        }
      })
      .catch((error: unknown) => {
        if (!active || joinTimedOut) return;
        window.clearTimeout(joinTimeout);
        const failedRoom = joinedRoom;
        joinedRoom = null;
        roomRef.current = null;
        if (failedRoom) {
          void failedRoom
            .leave()
            .catch((leaveError: unknown) =>
              console.error("Could not close the neighborhood room.", leaveError),
            );
        }
        console.error("Neighbourhood connection failed.", error);
        setConnectionError(connectionErrorMessage(error));
        setConnectionState("unavailable");
        scheduleRetry();
      });

    return () => {
      active = false;
      window.clearTimeout(joinTimeout);
      window.clearTimeout(stateTimeout);
      window.clearTimeout(retryTimeout);
      roomRef.current = null;
      if (joinedRoom) {
        void joinedRoom
          .leave()
          .catch((error: unknown) =>
            console.error("Could not close the neighborhood room.", error),
          );
      }
    };
  }, [attempt, locationId, locationIsPlayable, slug, setAttempt]);

  const sameLocation = roomLocationId === locationId;
  return {
    connectionState:
      !sameLocation && connectionState === "connected" ? ("connecting" as const) : connectionState,
    connectionError,
    players: sameLocation ? players : [],
    sessionId: sameLocation ? sessionId : null,
    roomRef,
  };
}

function directionIntent(directions: ReadonlySet<MovementDirection>) {
  return {
    x: Number(directions.has("east")) - Number(directions.has("west")),
    y: Number(directions.has("south")) - Number(directions.has("north")),
  };
}

/** Keyboard keys that walk the character. Taps and clicks on the ground use the same intent. */
const KEY_DIRECTIONS: Readonly<Record<string, MovementDirection>> = {
  ArrowUp: "north",
  KeyW: "north",
  ArrowDown: "south",
  KeyS: "south",
  ArrowLeft: "west",
  KeyA: "west",
  ArrowRight: "east",
  KeyD: "east",
};

function homeTypeFromRecord(value: unknown) {
  if (!isRecord(value) || typeof value["houseTypeId"] !== "string") return null;
  return value["houseTypeId"];
}

export function PlayableNeighborhood() {
  const navigate = useNavigate();
  const href = useLocation({ select: (location) => location.href });
  const requestedWorkplace = new URLSearchParams(href.split("?")[1]?.split("#")[0] ?? "").get(
    "workplace",
  );
  const handledWorkplace = useRef<string | null>(null);
  const approachOwner = useRef<{ slug: string; targetId: string } | null>(null);
  const [approachAttempt, setApproachAttempt] = useState(0);
  const queryClient = useQueryClient();
  const { simulation } = useGameTime();
  const worldClock = useWorldClock();
  const [connectionAttempt, setConnectionAttempt] = useState(0);

  // The neighbourhood is a game viewport, not a document section. Prevent the browser
  // page from scrolling while this route is mounted, then restore the previous shell state.
  useEffect(() => {
    const body = document.body;
    const root = document.documentElement;
    const previous = {
      bodyOverflow: body.style.overflow,
      rootOverflow: root.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
      rootOverscroll: root.style.overscrollBehavior,
    };
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    root.style.overscrollBehavior = "none";
    return () => {
      body.style.overflow = previous.bodyOverflow;
      root.style.overflow = previous.rootOverflow;
      body.style.overscrollBehavior = previous.bodyOverscroll;
      root.style.overscrollBehavior = previous.rootOverscroll;
    };
  }, []);
  const characterQuery = useQuery(q.character());
  // Keep the local player appearance tied to the latest authenticated equipment query.
  // The room snapshot remains authoritative for movement and for every other player.
  const equipmentQuery = useQuery({
    ...q.equipment(),
    enabled: !!characterQuery.data?.id,
  });
  const walletQuery = useQuery(q.wallet());
  const locationsQuery = useQuery({
    ...q.locations(),
    enabled: !!characterQuery.data?.current_location_id,
  });
  const currentLocation = locationsQuery.data?.find(
    (location) => location.id === characterQuery.data?.current_location_id,
  );
  const homeQuery = useQuery({
    ...canonicalHomeOptions(characterQuery.data?.id),
    enabled: !!characterQuery.data?.id,
  });
  const homePropertyId = isRecord(homeQuery.data) && typeof homeQuery.data["propertyId"] === "string"
    ? homeQuery.data["propertyId"]
    : null;
  // The canonical home response identifies the listing, not its location.
  // Resolve that exact listing using the existing read-only property contract.
  const homeLocationQuery = useQuery({
    queryKey: ["canonicalHomeLocation", homePropertyId],
    enabled: !!homePropertyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("game_properties")
        .select("location_id")
        .eq("id", homePropertyId!)
        .maybeSingle();
      if (error) throw error;
      return data?.location_id ?? null;
    },
  });
  const homeLocationId = homeLocationQuery.data ?? null;
  const district = useMemo(
    () => playableDistrictForLocation(currentLocation, homeLocationId),
    [currentLocation, homeLocationId],
  );
  const area = district?.area ?? neighborhoodAreaForSlug("city-centre");
  const homeTypeId = district?.personalHome ? homeTypeFromRecord(homeQuery.data) : null;
  const compoundVehicles = useQuery({
    queryKey: [OWNED_VEHICLES_QUERY_KEY, characterQuery.data?.id],
    enabled: !!characterQuery.data?.id && !!homeTypeId && !!area.residentialCompound,
    queryFn: () => ownedVehicleModelIds(characterQuery.data!.id),
  });
  const npcQuery = useQuery({ ...q.npcs(), enabled: !!currentLocation?.id });
  const npcRelationships = useQuery({ ...q.npcRelationships(), enabled: !!currentLocation?.id });
  const placesQuery = useQuery({ ...q.places(), enabled: !!currentLocation?.id });
  const shopItemsQuery = useQuery({ ...q.shopItems(), enabled: !!currentLocation?.id });
  const jobsQuery = useQuery({ ...q.jobs(), enabled: !!currentLocation?.id });
  const [commuting, setCommuting] = useState(false);
  const [workActivityPending, setWorkActivityPending] = useState(false);
  const { connectionState, connectionError, players, sessionId, roomRef } =
    useNeighborhoodConnection(
      currentLocation?.id,
      currentLocation?.slug,
      district !== null,
      connectionAttempt,
      setConnectionAttempt,
      (message) => {
        const notice = commuteNotice(message);
        if (!notice) return;
        setCommuting(notice.heading);
        if (notice.toast) toast[notice.toast.kind](notice.toast.text);
        if (notice.openWork) {
          setWorkView("actions");
          setActivePanel("work");
        }
      },
    );
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageModelId, setGarageModelId] = useState<string | null>(null);
  const ownedGarageModels = compoundVehicles.data ?? [];
  const parkedModelId = garageModelId && ownedGarageModels.includes(garageModelId) ? garageModelId : ownedGarageModels[0] ?? null;
  const [compoundActivity, setCompoundActivity] = useState<CompoundActivity | null>(null);
  const [directions, setDirections] = useState<ReadonlySet<MovementDirection>>(() => new Set());
  const [groundTarget, setGroundTarget] = useState<{ x: number; y: number } | null>(null);
  const groundTargetRef = useRef(groundTarget);
  groundTargetRef.current = groundTarget;
  const transition = useOutsideTransition();
  const leavingStepsRef = useRef({ data: false, scene: false });
  const [scene, setScene] = useState<NeighborhoodSceneHandle | null>(null);
  const [cameraFollow, setCameraFollow] = useState({ following: false, automatic: false });
  const handleFollowState = useCallback((following: boolean, automatic: boolean) => {
    setCameraFollow((current) => current.following === following && current.automatic === automatic ? current : { following, automatic });
  }, []);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [markerKinds, setMarkerKinds] = useState<readonly ("home" | "market" | "work")[]>(["home", "market", "work"]);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [zoom, setZoom] = useState<number>(NEIGHBORHOOD_CAMERA.defaultZoom);
  const [featureLabel, setFeatureLabel] = useState<string | null>(null);
  const directionsRef = useRef(directions);
  directionsRef.current = directions;
  const lastIntentRef = useRef("0:0");
  const [activePanel, setActivePanel] = useState<InteractionPanel | null>(null);
  const [selectedBuildingName, setSelectedBuildingName] = useState<string | null>(null);
  const [selectedShopSlug, setSelectedShopSlug] = useState<string | null | undefined>(undefined);
  /** A tapped building or person the character is walking to; interaction opens on arrival. */
  const [pendingTargetId, setPendingTargetId] = useState<string | null>(null);
  /** Set while the character walks to its home door after Go home. */
  const [homeBound, setHomeBound] = useState(false);
  const [businessView, setBusinessView] = useState<BusinessView>("actions");
  const [workView, setWorkView] = useState<"actions" | "interior">("actions");
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [npcDialogue, setNpcDialogue] = useState<string | null>(null);
  const [npcPositionOverrides, setNpcPositionOverrides] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [zoneState, dispatchZone] = useReducer(neighborhoodReducer, initialNeighborhoodState);
  const [hasWalked, setHasWalked] = useState(false);
  const autoWalkRouteRef = useRef<{ route: WorldPoint[]; index: number; arrivalRadius: number; progressIndex: number; lastProgressAt: number } | null>(null);
  const zoneModalOpen = zoneState.activeZoneId !== null || zoneState.activeNpcId !== null;
  const anyModalOpen = activePanel !== null || zoneModalOpen || garageOpen;
  useEffect(() => {
    setGarageOpen(false);
    setGarageModelId(null);
  }, [currentLocation?.id, homeTypeId]);
  useEffect(() => {
    if (connectionState !== "connected") setGarageOpen(false);
  }, [connectionState]);

  const player = players.find((candidate) => candidate.sessionId === sessionId);
  const playerRef = useRef(player);
  playerRef.current = player;

  const startPathfindingTo = useCallback(
    (targetScenePoint: WorldPoint, arrivalRadius?: number) => {
      setCompoundActivity(null);
      const currentPlayer = playerRef.current;
      if (currentPlayer && district) {
        const plannedRoute = planCommuteRoute(
          { x: currentPlayer.x, y: currentPlayer.y },
          targetScenePoint,
          district.origin,
          area.objects,
          area.obstacles,
          area.roads,
          arrivalRadius,
        );
        autoWalkRouteRef.current =
          plannedRoute && plannedRoute.length > 0 ? { route: plannedRoute, index: 0, arrivalRadius: arrivalRadius ?? COMMUTE_ARRIVAL_PX, progressIndex: 0, lastProgressAt: performance.now() } : null;
      } else {
        autoWalkRouteRef.current = null;
      }
      directionsRef.current = new Set();
      setDirections(new Set());
      if (!autoWalkRouteRef.current) {
        groundTargetRef.current = null;
        setGroundTarget(null);
        setPendingTargetId(null);
        dispatchZone(setPendingZoneId(null));
        setHomeBound(false);
        toast.error("No walkable route to that entrance. Try another approach.");
        return false;
      }
      setHasWalked(true);
      groundTargetRef.current = targetScenePoint;
      setGroundTarget(targetScenePoint);
      return true;
    },
    [area.objects, area.obstacles, area.roads, district],
  );

  useEffect(() => {
    if (!player || !district) return;
    const scenePoint = toScene({ x: player.x, y: player.y }, district.origin);
    const [threeX, threeZ] = scenePointToThreeXZ(scenePoint);
    publishLivePlayerPose({
      worldX: player.x,
      worldY: player.y,
      sceneX: scenePoint.x,
      sceneY: scenePoint.y,
      threeX,
      threeZ,
      locationSlug: currentLocation?.slug ?? "city-centre",
      updatedAt: Date.now(),
    });
  }, [currentLocation?.slug, district, player]);
  // Neighbourhood checkpoints are saved by the multiplayer server, not by the browser.
  const actionAnimation = simulation.currentAction
    ? avatarAnimationForActivity(simulation.currentAction.animation)
    : workActivityPending && activePanel === "work" && connectionState === "connected"
      ? ("work" as const)
      : undefined;
  const currentCompoundActivity = activeCompoundActivity(
    compoundActivity, currentLocation?.id,
    player && district ? toScene(player, district.origin) : null,
    connectionState !== "connected" || directions.size > 0 || !!groundTarget || anyModalOpen || !!simulation.currentAction || commuting || !!characterQuery.data?.inside_home_property_id,
    GROUND_ARRIVE_DISTANCE,
  );
  useEffect(() => {
    if (compoundActivity && !currentCompoundActivity) setCompoundActivity(null);
  }, [compoundActivity, currentCompoundActivity]);
  const compoundPose = currentCompoundActivity ? compoundActivityPoses[currentCompoundActivity.id] : undefined;
  const scenePlayers = useMemo(() => {
    const localEquipment =
      equipmentQuery.data === undefined
        ? null
        : JSON.stringify(publicWornEquipment(equipmentQuery.data));
    // A confirmed interior owns the local avatar; a stale street presence must not render it.
    return players
      .filter(
        (candidate) =>
          candidate.sessionId !== sessionId || !characterQuery.data?.inside_home_property_id,
      )
      .map((candidate) => ({
        ...candidate,
        ...(candidate.sessionId === sessionId && localEquipment !== null
          ? { equipment: localEquipment }
          : {}),
        ...(candidate.sessionId === sessionId && actionAnimation ? { actionAnimation } : {}),
        ...(candidate.sessionId === sessionId && compoundPose ? { compoundPose } : {}),
      }));
  }, [
    actionAnimation,
    compoundPose,
    equipmentQuery.data,
    players,
    sessionId,
    characterQuery.data?.inside_home_property_id,
  ]);
  useEffect(() => setNpcPositionOverrides({}), [currentLocation?.id]);
  const locationIndexes = useMemo(() => {
    const slugById = new Map<string, string>();
    const idBySlug = new Map<string, string>();

    for (const location of locationsQuery.data ?? []) {
      if (!slugById.has(location.id)) {
        slugById.set(location.id, location.slug);
      }
      if (!idBySlug.has(location.slug)) {
        idBySlug.set(location.slug, location.id);
      }
    }

    return { slugById, idBySlug };
  }, [locationsQuery.data]);

  const npcDefinitions = useMemo(() => {
    if (!npcQuery.data || !locationsQuery.data) return [];
    const savedNpcs = new Map(npcQuery.data.map((npc) => [npc.id, npc]));
    return NPC_CATALOG.flatMap((base) => {
      const saved = savedNpcs.get(base.id);
      if (!saved) return [];
      return [npcFromSavedDefinition(base, saved, (id) => locationIndexes.slugById.get(id))];
    });
  }, [npcQuery.data, locationsQuery.data, locationIndexes]);

  const scheduledNpcs = useMemo(() => {
    if (!currentLocation) return [];
    return npcDefinitions.flatMap((npc) => {
      const activity = npcActivityAt(
        npc,
        simulation.gameTime,
        (slug) => locationIndexes.idBySlug.get(slug) ?? null,
      );
      return activity.destinationSlug === currentLocation.slug ? [{ npc, activity }] : [];
    });
  }, [currentLocation, npcDefinitions, simulation.gameTime, locationIndexes]);

  const activeNpcs = useMemo((): NeighborhoodNpcView[] => {
    const slots = area.objects.filter((object) => object.kind === "npc");
    if (!district) return [];
    const bounds = neighborhoodSceneBounds(district.origin);
    const occupied = [
      ...area.objects.filter((object) => object.kind !== "npc" && !object.walkIn).map(neighborhoodBuildingFootprint),
      ...(area.obstacles ?? []).map(neighborhoodObstacleFootprint),
    ];
    const starts: WorldPoint[] = [];
    const targets: WorldPoint[] = [];
    const destinations = {
      home: area.objects.find((object) => object.kind === "home"),
      work: area.objects.find((object) => object.kind === "work"),
      market: area.objects.find((object) => object.kind === "market"),
    };
    const parkDestination =
      area.obstacles?.find((obstacle) => obstacle.kind === "bench") ?? destinations.market;

    const anchors = slots.length > 0 ? slots : area.objects.filter((object) => object.kind !== "npc");
    return scheduledNpcs.flatMap(({ npc, activity }, index) => {
      const slot = neighborhoodNpcSpawnPoint(anchors, index, occupied, starts, bounds);
      if (!slot) return [];
      const destinationObject =
        activity.destination === "park" ? parkDestination : destinations[activity.destination];
      const destination = neighborhoodNpcDestinationPoint(destinationObject ?? slot, index, occupied, targets, bounds);
      const current = npcPositionOverrides[npc.id] ?? slot;
      const target = destination ?? slot;
      starts.push(slot);
      targets.push(target);
      const targetX = target.x;
      const targetY = target.y;
      const isMoving =
        !simulation.paused && Math.hypot(targetX - current.x, targetY - current.y) > 2;
      const activityKind = isMoving
        ? "walking"
        : activity.destination === "work"
          ? "working"
          : activity.destination === "market"
            ? "shopping"
            : activity.destination === "park"
              ? "socializing"
              : activity.label.toLowerCase().includes("sleep")
                ? "sleeping"
                : "resting";
      return [{
        id: npc.id,
        name: npc.name,
        role: npc.role,
        activity: activity.label,
        available: activity.available,
        isPaused: simulation.paused,
        activityKind,
        x: current.x,
        y: current.y,
        targetX,
        targetY,
        isMoving,
      }];
    });
  }, [area.objects, area.obstacles, scheduledNpcs, npcPositionOverrides, simulation.paused, district]);
  const localPlaces =
    placesQuery.data?.filter((place) => place.location_id === currentLocation?.id) ?? [];
  const hasShopOffers =
    shopItemsQuery.data?.some((offer) => offer.shop?.location_id === currentLocation?.id) ?? false;
  const hasSelectedShopOffers =
    selectedShopSlug === undefined
      ? hasShopOffers
      : selectedShopSlug !== null &&
        (shopItemsQuery.data?.some(
          (offer) =>
            offer.shop?.location_id === currentLocation?.id && offer.shop.slug === selectedShopSlug,
        ) ??
          false);
  const hasBankServices =
    currentLocation?.type === "bank" ||
    localPlaces.some((place) => place.category === "bank" || place.category === "atm");
  const hasCareerServices =
    // Deliberately not filtered on is_available: an unavailable career still shows its entrance,
    // so the walk happens and the panel explains why clock-in is blocked (CR-05/CR-06).
    jobsQuery.data?.some((job) => job.location_id === currentLocation?.id) ?? false;
  const hasVenueInterior = currentLocation ? hasLocationVenueDesign(currentLocation.slug) : false;
  const hasSelectedVenueInterior = currentLocation
    ? hasBuildingVenueInterior(currentLocation.slug, selectedShopSlug)
    : false;
  const shouldPrepareVenue =
    (activePanel === "business" && businessView === "actions" && hasSelectedVenueInterior) ||
    (activePanel === "work" && workView === "actions" && hasVenueInterior);
  const venuePreloadSlug = currentLocation?.slug;
  const venuePreloadName = currentLocation?.name;

  useEffect(() => {
    if (
      !shouldPrepareVenue ||
      !venuePreloadSlug ||
      !venuePreloadName ||
      !canPreloadVenueInBrowser()
    ) {
      return;
    }
    const venue = getLocationVenueDesign(venuePreloadSlug, venuePreloadName);
    void preloadVenueModule(venuePreloadSlug, venue);
  }, [shouldPrepareVenue, venuePreloadSlug, venuePreloadName]);

  const activityLandmarkId = Object.entries(MAP_LANDMARK_LOCATION_SLUG).find(
    ([, slug]) => !!slug && slug === currentLocation?.slug,
  )?.[0];
  const hasLocalBusinesses = localPlaces.some((place) =>
    BUSINESS_PLACE_CATEGORIES.has(place.category),
  );
  const interactionTargets = useMemo(() => {
    const buildings = area.objects.filter((object) => {
      if (object.kind === "home") return !!district?.personalHome && !!homeTypeId;
      if (object.kind === "market")
        return hasShopOffers || hasLocalBusinesses || hasBankServices || hasVenueInterior;
      if (object.kind === "work") return hasCareerServices;
      return false;
    });
    const npcTargets = activeNpcs
      .filter((npc) => npc.available && !npc.isMoving)
      .map((npc): (typeof area.objects)[number] => ({
        id: npc.id,
        name: npc.name,
        kind: "npc",
        x: npc.x,
        y: npc.y,
      }));
    return [...buildings, ...npcTargets];
  }, [
    activeNpcs,
    area,
    district?.personalHome,
    hasBankServices,
    hasCareerServices,
    hasLocalBusinesses,
    hasShopOffers,
    hasVenueInterior,
    homeTypeId,
  ]);
  useEffect(() => {
    if (!pendingTargetId || interactionTargets.some((target) => target.id === pendingTargetId)) {
      return;
    }
    setPendingTargetId(null);
    autoWalkRouteRef.current = null;
    groundTargetRef.current = null;
    setGroundTarget(null);
  }, [interactionTargets, pendingTargetId]);

  const playerScenePoint = useMemo(() => {
    if (!player || !district) return null;
    return toScene({ x: player.x, y: player.y }, district.origin);
  }, [district, player]);
  const zoneNpcs = useMemo(
    () => (area.zoneLayout ? NEIGHBORHOOD_ZONE_NPCS : []),
    [area.zoneLayout],
  );
  const nearbyZoneMatch = useMemo(() => {
    if (!area.zoneLayout || !playerScenePoint) return null;
    return nearestInteractableZone(playerScenePoint);
  }, [area.zoneLayout, playerScenePoint]);
  const nearbyZoneNpcMatch = useMemo(() => {
    if (!area.zoneLayout || !playerScenePoint) return null;
    return nearestZoneNpc(playerScenePoint, zoneNpcs);
  }, [area.zoneLayout, playerScenePoint, zoneNpcs]);
  const nearbyObject = useMemo(() => {
    if (!playerScenePoint) return null;
    return nearestInteraction(playerScenePoint, interactionTargets);
  }, [interactionTargets, playerScenePoint]);
  const workEntrance = useMemo(
    () => (hasCareerServices ? area.objects.find((object) => object.kind === "work") : undefined),
    [area, hasCareerServices],
  );
  const atWorkplaceEntrance =
    connectionState === "connected" &&
    !!playerScenePoint &&
    !!workEntrance &&
    atCareerEntrance(playerScenePoint, workEntrance);
  const workplaceArrival = useMemo(
    () =>
      currentLocation?.id
        ? { locationId: currentLocation.id, atEntrance: atWorkplaceEntrance }
        : undefined,
    [currentLocation?.id, atWorkplaceEntrance],
  );
  const nearbyNpc =
    nearbyObject?.kind === "npc"
      ? (activeNpcs.find((npc) => npc.id === nearbyObject.id) ?? null)
      : null;
  const selectedNpc = selectedNpcId
    ? (activeNpcs.find((npc) => npc.id === selectedNpcId) ?? null)
    : nearbyNpc;
  const npcInteraction = useGameAction(rpc.interactWithNpc, {
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: q.npcRelationships().queryKey });
      setNpcDialogue(result.message);
      toast[result.accepted ? "success" : "message"](result.message);
    },
  });

  const enterHome = useMutation({
    onMutate: () => beginTransition("entering", "Heading to your door", 3),
    mutationFn: async () => {
      if (!district?.personalHome || !homeTypeId)
        throw new Error("Your home entrance is not available at this location.");
      const { data, error } = await supabase.rpc("enter_player_home");
      if (error) throw new Error(error.message);
      if (!isRecord(data) || typeof data["locationId"] !== "string")
        throw new Error("The server did not confirm your home. Try again.");
      return data;
    },
    onSuccess: async () => {
      const room = roomRef.current;
      room?.send("move", { x: 0, y: 0 });
      completeTransitionStep("Going inside");
      await queryClient.invalidateQueries({ queryKey: q.character().queryKey });
      await navigate({ to: "/house" });
    },
    onError: () => endTransition(),
  });
  /** Go home walks the character to the home door first; entry starts only on arrival. */
  const homeObject = area.objects.find((object) => object.kind === "home");
  const enterHomeNow = enterHome.mutate;
  const nearHome = nearbyObject?.kind === "home";
  const activateHome = useCallback(() => {
    if (nearHome || !homeObject || !district?.personalHome) {
      enterHomeNow();
      return;
    }
    setHomeBound(startPathfindingTo({ x: homeObject.x, y: homeObject.y }));
  }, [nearHome, homeObject, district?.personalHome, enterHomeNow, startPathfindingTo]);
  const enteringHome = enterHome.isPending;
  // Keep the network-owned actor in the current district, rather than opening a second canvas.
  const walkToCompound = () => {
    if (connectionState !== "connected" || !district?.personalHome || !homeObject) return;
    setPendingTargetId(null);
    dispatchZone(setPendingZoneId(null));
    setHomeBound(false);
    if (startPathfindingTo({ x: homeObject.x, y: homeObject.y })) {
      toast.message("Walking to your home entrance");
    }
  };
  useEffect(() => {
    if (connectionState !== "connected" || !homeBound || nearbyObject?.kind !== "home") return;
    setHomeBound(false);
    enterHome.mutate();
    // enterHome is stable for this render; the effect only reacts to arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionState, homeBound, nearbyObject]);

  useEffect(() => {
    directionsRef.current = new Set();
    setDirections(new Set());
    autoWalkRouteRef.current = null;
    groundTargetRef.current = null;
    setGroundTarget(null);
    setPendingTargetId(null);
    setHomeBound(false);
    setCompoundActivity(null);
    dispatchZone(setPendingZoneId(null));
    dispatchZone(closeZoneInteraction());
    lastIntentRef.current = "0:0";
    setZoom(NEIGHBORHOOD_CAMERA.defaultZoom);
    setActivePanel(null);
    setSelectedBuildingName(null);
    setSelectedShopSlug(undefined);
    setBusinessView("actions");
    setWorkView("actions");
    setSelectedNpcId(null);
    setNpcDialogue(null);
  }, [currentLocation?.id]);

  // Discard input from the old room. Reconnecting must require a fresh movement intent.
  useEffect(() => {
    if (connectionState === "connected") return;
    setCommuting(false);
    approachOwner.current = null;
    directionsRef.current = new Set();
    setDirections(new Set());
    lastIntentRef.current = "0:0";
    autoWalkRouteRef.current = null;
    groundTargetRef.current = null;
    setGroundTarget(null);
    setPendingTargetId(null);
    setHomeBound(false);
    dispatchZone(setPendingZoneId(null));
    dispatchZone(closeZoneInteraction());
    setActivePanel(null);
  }, [connectionState, currentLocation?.id]);

  /** Career shifts ask the server to walk the character to work from this neighbourhood. */
  useEffect(() => {
    const requestCommute = (event: Event) => {
      const shiftId = (event as CustomEvent<{ shiftId?: unknown }>).detail?.shiftId;
      if (connectionState === "connected" && typeof shiftId === "string")
        roomRef.current?.send("commute-to-work", { shiftId });
    };
    window.addEventListener("osun:commute-to-work", requestCommute);
    return () => window.removeEventListener("osun:commute-to-work", requestCommute);
  }, [connectionState, roomRef]);

  /** Keyboard walking. Pressing a key cancels a tapped destination. */
  useEffect(() => {
    if (connectionState !== "connected" || anyModalOpen) return;
    const set = (event: KeyboardEvent, pressed: boolean) => {
      const direction = KEY_DIRECTIONS[event.code];
      if (!direction) return;
      if (pressed) {
        autoWalkRouteRef.current = null;
        groundTargetRef.current = null;
        setGroundTarget(null);
        setPendingTargetId(null);
        dispatchZone(setPendingZoneId(null));
        setHomeBound(false);
        setHasWalked(true);
      }
      const next = new Set(directionsRef.current);
      if (pressed) next.add(direction);
      else next.delete(direction);
      directionsRef.current = next;
      setDirections(next);
    };
    const down = (event: KeyboardEvent) => {
      if (!KEY_DIRECTIONS[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button, summary, [contenteditable=true]")) return;
      event.preventDefault();
      if (!event.repeat) set(event, true);
    };
    const up = (event: KeyboardEvent) => set(event, false);
    const clear = () => {
      directionsRef.current = new Set();
      setDirections(directionsRef.current);
      autoWalkRouteRef.current = null;
      groundTargetRef.current = null;
      setGroundTarget(null);
      setPendingTargetId(null);
      setHomeBound(false);
      dispatchZone(setPendingZoneId(null));
      roomRef.current?.send("move", { x: 0, y: 0 });
      lastIntentRef.current = "0:0";
    };
    const visibility = () => { if (document.hidden) clear(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [connectionState, anyModalOpen, roomRef]);

  /** Consume Walk Here / Board Keke navigation commands issued from the City Map. */
  const hasActivePlayer = Boolean(player);
  useEffect(() => {
    const activePlayer = playerRef.current;
    if (
      connectionState !== "connected" ||
      !hasActivePlayer ||
      !activePlayer ||
      !district ||
      !roomRef.current
    )
      return undefined;
    const pendingNav = consumeNeighborhoodNavigation();
    if (!pendingNav) return undefined;

    const room = roomRef.current;
    if (pendingNav.mode === "keke") {
      const worldDropOff = toWorld(pendingNav.dropOffScenePoint, district.origin);
      let acked = false;
      const onArrived = () => {
        acked = true;
      };
      room.onMessage("keke-arrived", onArrived);
      room.send("keke-dropoff", worldDropOff);
      dispatchZone(setPendingZoneId(pendingNav.primaryZoneId));
      const [dropThreeX, dropThreeZ] = scenePointToThreeXZ(pendingNav.dropOffScenePoint);
      publishLivePlayerPose({
        worldX: worldDropOff.x,
        worldY: worldDropOff.y,
        sceneX: pendingNav.dropOffScenePoint.x,
        sceneY: pendingNav.dropOffScenePoint.y,
        threeX: dropThreeX,
        threeZ: dropThreeZ,
        locationSlug: currentLocation?.slug ?? "city-centre",
        updatedAt: Date.now(),
      });
      toast.success(
        `Keke dropped you off at ${pendingNav.landmarkName} (-₦${pendingNav.fare.toLocaleString("en-NG")})`,
      );
      const fallbackTimer = window.setTimeout(() => {
        if (acked) return;
        startPathfindingTo(pendingNav.dropOffScenePoint);
      }, 450);
      return () => window.clearTimeout(fallbackTimer);
    }

    setPendingTargetId(null);
    setHomeBound(false);
    dispatchZone(setPendingZoneId(pendingNav.primaryZoneId));
    if (startPathfindingTo(pendingNav.targetScenePoint))
      toast.message(`Walking to ${pendingNav.landmarkName}`);
    return undefined;
  }, [
    connectionState,
    currentLocation?.slug,
    district,
    hasActivePlayer,
    roomRef,
    startPathfindingTo,
  ]);

  /** Tapping or clicking the ground walks the character there. Panels hold them in place. */
  const tapGround = (point: { x: number; y: number }) => {
    if (connectionState !== "connected" || !playerRef.current || anyModalOpen) return;
    setPendingTargetId(null);
    dispatchZone(setPendingZoneId(null));
    setHomeBound(false);
    startPathfindingTo(point, GROUND_ARRIVE_DISTANCE);
  };

  useEffect(() => {
    if (connectionState !== "connected") return;
    if (anyModalOpen) {
      directionsRef.current = new Set();
      setDirections(new Set());
      autoWalkRouteRef.current = null;
      groundTargetRef.current = null;
      setGroundTarget(null);
      setPendingTargetId(null);
      dispatchZone(setPendingZoneId(null));
      setHomeBound(false);
      roomRef.current?.send("move", { x: 0, y: 0 });
      lastIntentRef.current = "0:0";
    }
    const interval = window.setInterval(() => {
      const room = roomRef.current;
      if (!room) return;
      const currentPlayer = playerRef.current;
      const position = currentPlayer ? { x: currentPlayer.x, y: currentPlayer.y } : null;
      const scenePos =
        currentPlayer && district
          ? toScene({ x: currentPlayer.x, y: currentPlayer.y }, district.origin)
          : null;
      const target = groundTargetRef.current;
      const approachingWork = !!pendingTargetId && pendingTargetId === workEntrance?.id;
      if (
        target &&
        scenePos &&
        Math.hypot(target.x - scenePos.x, target.y - scenePos.y) <= (autoWalkRouteRef.current?.arrivalRadius ?? GROUND_ARRIVE_DISTANCE)
      ) {
        groundTargetRef.current = null;
        autoWalkRouteRef.current = null;
        setGroundTarget(null);
      }

      let autoIntent: { x: number; y: number } | null = null;
      if (autoWalkRouteRef.current && position) {
        const stepped = commuteIntent(
          position,
          autoWalkRouteRef.current.route,
          autoWalkRouteRef.current.index,
          district?.origin && target ? { origin: district.origin, target, radius: autoWalkRouteRef.current.arrivalRadius } : undefined,
        );
        const route = autoWalkRouteRef.current;
        route.index = stepped.index;
        const now = performance.now();
        if (stepped.index > route.progressIndex) {
          route.progressIndex = stepped.index;
          route.lastProgressAt = now;
        }
        const stalled = now - route.lastProgressAt >= COMMUTE_STALL_TICKS * 50;
        autoIntent = stalled ? null : stepped.intent;
        if (stalled || !stepped.intent) {
          autoWalkRouteRef.current = null;
          groundTargetRef.current = null;
          setGroundTarget(null);
          if (stalled || (target && scenePos && Math.hypot(target.x - scenePos.x, target.y - scenePos.y) > route.arrivalRadius)) {
            approachOwner.current = null;
            setPendingTargetId(null);
            setHomeBound(false);
            dispatchZone(setPendingZoneId(null));
            toast.error("Walking stopped before reaching the destination. Try another approach.");
          } else if (approachingWork && !atCareerEntrance(scenePos, workEntrance ?? null)) {
            approachOwner.current = null;
            setPendingTargetId(null);
            toast.error("Workplace entrance was not reached. Retry the approach.");
          }
        }
      }

      // Only a validated route may drive automatic movement. Never steer through a wall
      // because planning failed or its waypoints were exhausted.
      const tapped = autoIntent;
      const intent = anyModalOpen
        ? { x: 0, y: 0 }
        : (tapped ?? directionIntent(directionsRef.current));
      const next = `${intent.x}:${intent.y}`;
      if (next !== lastIntentRef.current || intent.x !== 0 || intent.y !== 0) {
        room.send("move", intent);
        lastIntentRef.current = next;
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [anyModalOpen, connectionState, district, roomRef, pendingTargetId, workEntrance]);

  /**
   * Leaving the house: report real loads, then close the veil once the neighbourhood has
   * settled, whether it connected or failed, so the page is never hidden behind it.
   */
  useEffect(() => {
    if (transition.kind !== "leaving") return;
    const steps = leavingStepsRef.current;
    if (!steps.data && currentLocation && npcQuery.isFetched && placesQuery.isFetched) {
      steps.data = true;
      completeTransitionStep("Connecting to the streets");
    }
    if (!steps.scene && connectionState === "connected" && scene) {
      steps.scene = true;
      completeTransitionStep("Ready");
    }
    const settled =
      connectionState === "unavailable" ||
      connectionState === "wrong-area" ||
      (connectionState === "connected" && scene !== null);
    if (settled) {
      if (connectionState === "connected" && area.residentialCompound &&
          district?.personalHome && playerRef.current &&
          characterQuery.data?.inside_home_property_id === null && homeObject &&
          !anyModalOpen) {
        // The room restores the authoritative checkpoint. Walk to the actual doorstep
        // without inventing a new spawn or overwriting the saved world position.
        const position = toScene(playerRef.current, district.origin);
        if (Math.hypot(position.x - homeObject.x, position.y - homeObject.y) > GROUND_ARRIVE_DISTANCE) {
          setPendingTargetId(null);
          setHomeBound(false);
          if (startPathfindingTo({ x: homeObject.x, y: homeObject.y }, GROUND_ARRIVE_DISTANCE)) {
            toast.message("Walking to your compound doorstep");
          }
        }
      }
      endTransition();
      leavingStepsRef.current = { data: false, scene: false };
    }
  }, [
    transition,
    currentLocation,
    connectionState,
    npcQuery.isFetched,
    placesQuery.isFetched,
    scene,
    area.residentialCompound,
    district,
    characterQuery.data?.inside_home_property_id,
    homeObject,
    anyModalOpen,
    startPathfindingTo,
  ]);

  // If the player leaves this page mid-transition, never leave the veil behind.
  useEffect(
    () => () => {
      if (currentTransitionKind() === "leaving") endTransition();
    },
    [],
  );

  const openZoneOrNpcInteraction = useCallback(() => {
    if (nearbyZoneMatch) {
      dispatchZone(openZoneInteraction({ zoneId: nearbyZoneMatch.zone.id }));
      return true;
    }
    if (nearbyZoneNpcMatch) {
      dispatchZone(openZoneInteraction({ npcId: nearbyZoneNpcMatch.npc.id }));
      return true;
    }
    return false;
  }, [nearbyZoneMatch, nearbyZoneNpcMatch]);

  const handleScene = useCallback((next: NeighborhoodSceneHandle | null) => setScene(next), []);
  const openInteraction = () => {
    if (openZoneOrNpcInteraction()) return;
    if (!nearbyObject) return;
    setSelectedBuildingName(nearbyObject.kind === "npc" ? null : nearbyObject.name);
    setSelectedShopSlug(nearbyObject.kind === "market" ? nearbyObject.shopSlug : undefined);
    if (nearbyObject.kind === "home") {
      activateHome();
    } else if (nearbyObject.kind === "npc") {
      setSelectedNpcId(nearbyObject.id);
      setNpcDialogue(null);
      setActivePanel("npc");
    } else if (nearbyObject.kind === "work") {
      setWorkView("actions");
      setActivePanel("work");
    } else {
      setBusinessView("actions");
      setActivePanel("business");
    }
  };
  const compoundTargets = useMemo(
    () => area.residentialCompound && district?.personalHome && homeTypeId
      ? compoundActionTargets(area.residentialCompound, residentialHomePresentation(homeTypeId)?.sharedFacilities ?? false)
      : [],
    [area.residentialCompound, district?.personalHome, homeTypeId],
  );
  const compoundNearby = connectionState === "connected" && !anyModalOpen && !commuting && !groundTarget && directions.size === 0 && !simulation.currentAction && playerScenePoint
    ? nearestCompoundAction(playerScenePoint, compoundTargets, GROUND_ARRIVE_DISTANCE * 2)
    : null;
  const sceneNearbyActions: NearbySceneActions | null = (() => {
    if (currentCompoundActivity) {
      return {
        ...currentCompoundActivity.anchor,
        height: 2.4,
        actions: [{ id: "primary", label: currentCompoundActivity.id === "courtyard" ? "Stand up" : "Stop activity", disabled: false }],
        onAction: () => setCompoundActivity(null),
      };
    }
    if (compoundNearby) {
      return {
        ...compoundNearby.point,
        height: 2.4,
        actions: [{ id: "primary", label: compoundNearby.label, disabled: enteringHome }],
        onAction: () => {
          if (compoundNearby.id === "home-entry") {
            activateHome();
          } else if (compoundNearby.id === "gate" && area.residentialCompound) {
            const placement = area.residentialCompound;
            tapGround(compoundStreetExit(placement));
          } else if (compoundNearby.id === "garage") {
            if (directionsRef.current.size || groundTargetRef.current || commuting || anyModalOpen) return;
            setGarageOpen(true);
          } else if (isCompoundActivity(compoundNearby.id) && currentLocation?.id && playerScenePoint) {
            if (directions.size || groundTargetRef.current || simulation.currentAction || commuting || anyModalOpen) return;
            setCompoundActivity({ id: compoundNearby.id, locationId: currentLocation.id, anchor: playerScenePoint });
          } else {
            toast.message(compoundNearby.detail);
          }
        },
      };
    }
    if (nearbyZoneMatch) {
      const { zone } = nearbyZoneMatch;
      return {
        x: zone.position.x,
        y: zone.position.y,
        height: 3,
        actions: nearbyActionsFor({
          kind: "zone",
          promptLabel: zone.promptLabel,
          category: zone.category,
          hasShop: Boolean(zone.shopSlug),
          hasHungerAction: zone.actions.some((action) => (action.needDeltas?.hunger ?? 0) > 0),
        }),
        onAction: handleSceneAction,
      };
    }
    if (nearbyZoneNpcMatch) {
      const { npc } = nearbyZoneNpcMatch;
      return {
        x: npc.position.x,
        y: npc.position.y,
        height: 2.6,
        actions: nearbyActionsFor({
          kind: "zoneNpc",
          npcName: npc.name.split("·")[0]?.trim() ?? npc.name,
        }),
        onAction: handleSceneAction,
      };
    }
    if (nearbyObject) {
      return {
        x: nearbyObject.x,
        y: nearbyObject.y,
        height: nearbyObject.walkIn ? 5.7 : 4.6,
        actions: nearbyActionsFor({
          kind: "object",
          objectKind: nearbyObject.kind,
          name:
            nearbyObject.kind === "npc"
              ? (nearbyNpc?.name ?? nearbyObject.name)
              : nearbyObject.name,
          enteringHome,
        }),
        onAction: handleSceneAction,
      };
    }
    return null;
  })();
  const primarySceneAction = useRef(sceneNearbyActions);
  primarySceneAction.current = sceneNearbyActions;
  useEffect(() => {
    if (connectionState !== "connected" || anyModalOpen) return;
    const activate = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.repeat || event.key.toLowerCase() !== "e" || (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(target.tagName)))) return;
      const actions = primarySceneAction.current;
      if (!actions?.actions.some((action) => action.id === "primary" && !action.disabled)) return;
      event.preventDefault();
      actions.onAction("primary");
    };
    window.addEventListener("keydown", activate);
    return () => window.removeEventListener("keydown", activate);
  }, [connectionState, anyModalOpen]);
  function handleSceneAction(id: NearbyActionId) {
    if (id === "bag") {
      void navigate({ to: "/inventory" });
      return;
    }
    openInteraction();
  }
  /** Tapping a building or person walks the character to it, then opens the interaction. */
  const selectWorldTarget = (targetId: string) => {
    const target = interactionTargets.find((candidate) => candidate.id === targetId);
    if (!target) return;
    approachOwner.current = null;
    dispatchZone(setPendingZoneId(null));
    setHomeBound(false);
    if (nearbyObject?.id === targetId && (target.kind !== "work" || atWorkplaceEntrance)) {
      autoWalkRouteRef.current = null;
      groundTargetRef.current = null;
      setGroundTarget(null);
      setPendingTargetId(null);
      openInteraction();
      return;
    }
    setPendingTargetId(targetId);
    if (startPathfindingTo({ x: target.x, y: target.y }))
      toast.message(`Walking to ${target.name}`);
  };
  useEffect(() => {
    if (!pendingTargetId) return;
    if (workEntrance?.id === pendingTargetId && atWorkplaceEntrance) {
      if (approachOwner.current && approachOwner.current.slug !== requestedWorkplace) return;
      approachOwner.current = null;
      setPendingTargetId(null);
      autoWalkRouteRef.current = null;
      groundTargetRef.current = null;
      setGroundTarget(null);
      setSelectedBuildingName(workEntrance.name);
      setSelectedShopSlug(undefined);
      setWorkView("actions");
      setActivePanel("work");
      return;
    }
    if (workEntrance?.id === pendingTargetId || nearbyObject?.id !== pendingTargetId) return;
    setPendingTargetId(null);
    openInteraction();
    // openInteraction reads the current nearby object, which this effect already tracks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTargetId, nearbyObject, workEntrance, atWorkplaceEntrance, requestedWorkplace]);

  // A career approach is one explicit, location-bound command. It uses the same walk path
  // and network movement intents as a normal building tap, never a shift RPC.
  useEffect(() => {
    const previous = approachOwner.current;
    if (
      previous &&
      (previous.slug !== requestedWorkplace || previous.slug !== currentLocation?.slug)
    ) {
      approachOwner.current = null;
      if (pendingTargetId === previous.targetId) {
        autoWalkRouteRef.current = null;
        groundTargetRef.current = null;
        setGroundTarget(null);
        setPendingTargetId(null);
      }
    }
    if (!requestedWorkplace) {
      handledWorkplace.current = null;
      return;
    }
    const requestKey = `${requestedWorkplace}:${approachAttempt}`;
    if (
      handledWorkplace.current === requestKey ||
      currentLocation?.slug !== requestedWorkplace ||
      connectionState !== "connected" ||
      !player ||
      !district ||
      !scene ||
      anyModalOpen ||
      commuting ||
      !jobsQuery.data
    )
      return;
    handledWorkplace.current = requestKey;
    if (!workEntrance) {
      toast.error("No workplace entrance is available here.");
      return;
    }
    dispatchZone(setPendingZoneId(null));
    setHomeBound(false);
    if (atWorkplaceEntrance) {
      setSelectedBuildingName(workEntrance.name);
      setSelectedShopSlug(undefined);
      setWorkView("actions");
      setActivePanel("work");
      return;
    }
    setPendingTargetId(workEntrance.id);
    if (startPathfindingTo({ x: workEntrance.x, y: workEntrance.y })) {
      approachOwner.current = { slug: requestedWorkplace, targetId: workEntrance.id };
      toast.message(`Walking to ${workEntrance.name}`);
    } else {
      approachOwner.current = null;
    }
  }, [
    requestedWorkplace,
    approachAttempt,
    currentLocation?.slug,
    connectionState,
    player,
    district,
    scene,
    anyModalOpen,
    commuting,
    jobsQuery.data,
    workEntrance,
    atWorkplaceEntrance,
    startPathfindingTo,
    pendingTargetId,
  ]);

  /** Tapping an InteractableZone or ZoneNpc walks to its walkable access point first, then opens the modal. */
  const selectZoneTarget = useCallback(
    (id: string) => {
      const zone = findInteractableZone(id);
      if (zone) {
        if (nearbyZoneMatch?.zone.id === id) {
          autoWalkRouteRef.current = null;
          groundTargetRef.current = null;
          setGroundTarget(null);
          setPendingTargetId(null);
          setHomeBound(false);
          dispatchZone(setPendingZoneId(null));
          dispatchZone(openZoneInteraction({ zoneId: id }));
          return;
        }
        setPendingTargetId(null);
        setHomeBound(false);
        dispatchZone(setPendingZoneId(id));
        if (startPathfindingTo(zone.accessPoint)) toast.message(`Walking to ${zone.title}`);
        return;
      }
      const npc = findZoneNpc(id);
      if (npc) {
        if (nearbyZoneNpcMatch?.npc.id === id) {
          autoWalkRouteRef.current = null;
          groundTargetRef.current = null;
          setGroundTarget(null);
          setPendingTargetId(null);
          setHomeBound(false);
          dispatchZone(setPendingZoneId(null));
          dispatchZone(openZoneInteraction({ npcId: id }));
          return;
        }
        setPendingTargetId(null);
        setHomeBound(false);
        dispatchZone(setPendingZoneId(id));
        if (startPathfindingTo(npc.accessPoint)) toast.message(`Walking to ${npc.name}`);
      }
    },
    [nearbyZoneMatch, nearbyZoneNpcMatch, startPathfindingTo],
  );

  useEffect(() => {
    const pendingId = zoneState.pendingZoneId;
    if (!pendingId) return;
    if (nearbyZoneMatch?.zone.id === pendingId) {
      dispatchZone(openZoneInteraction({ zoneId: pendingId }));
      return;
    }
    if (nearbyZoneNpcMatch?.npc.id === pendingId) {
      dispatchZone(openZoneInteraction({ npcId: pendingId }));
    }
  }, [nearbyZoneMatch, nearbyZoneNpcMatch, zoneState.pendingZoneId]);

  const handleNpcTipSelect = useCallback((npc: ZoneNpcSpec, tipIndex: number) => {
    const tip = npc.tips[tipIndex % npc.tips.length] ?? npc.greeting;
    dispatchZone(recordNpcChatAction({ tip }));
  }, []);

  const effectiveNeeds = useMemo(
    () => effectiveNeedsFromCharacter(characterQuery.data, simulation.needs),
    [characterQuery.data, simulation.needs],
  );
  const pocketBalance = walletQuery.data?.balance ?? 0;
  const bankBalance = walletQuery.data?.bank_balance ?? 0;
  const activeZoneSpec = findInteractableZone(zoneState.activeZoneId);
  const activeZoneNpc = findZoneNpc(zoneState.activeNpcId);
  const closeInteraction = (open: boolean) => {
    if (open) return;
    setActivePanel(null);
    setSelectedBuildingName(null);
    setSelectedShopSlug(undefined);
    setSelectedNpcId(null);
  };
  const relationship = npcRelationships.data?.find((row) => row.npc_id === selectedNpc?.id);
  const canInteractWithNpc =
    !!selectedNpc &&
    selectedNpc.available &&
    !selectedNpc.isMoving &&
    nearbyNpc?.id === selectedNpc.id &&
    npcRelationships.isSuccess;
  const eligibleNpcActions = socialActionsFor(
    {
      friendship: relationship?.friendship ?? 0,
      romance: relationship?.romance ?? 0,
      trust: relationship?.trust ?? 0,
      conflict: relationship?.conflict ?? 0,
      meetings: relationship?.meetings ?? 0,
      lastInteractionDay: relationship?.last_interaction_day ?? null,
      lastInteractionText: relationship?.last_interaction_text ?? null,
    },
    canInteractWithNpc,
  );
  const npcActions: readonly { action: SocialAction; label: string }[] = [
    { action: "greet", label: "Say hello" },
    { action: "work", label: "Ask about work" },
    { action: "interests", label: "Talk about interests" },
  ];
  const sceneReady = scene !== null;
  const loadingStage = neighbourhoodLoadingStage({
    pageLoading: false,
    connection: connectionState,
    connectionError,
    hasDistrict: district !== null,
    homeLoading: homeQuery.isLoading || (!!homePropertyId && homeLocationQuery.isLoading),
    sceneReady,
  });
  if (characterQuery.isLoading || locationsQuery.isLoading)
    return (
      <section className="neighborhood-page" aria-label="Playable neighborhood">
        <WorldLoadingIndicator
          presentation="screen"
          title="Opening the neighbourhood"
          detail="Loading your saved character and location…"
        />
      </section>
    );
  if (characterQuery.isError || locationsQuery.isError)
    return (
      <section className="neighborhood-page" aria-label="Playable neighborhood">
        <p role="alert">
          {characterQuery.error?.message ??
            locationsQuery.error?.message ??
            "Your character location could not be loaded."}
        </p>
        <Link to="/map">Back to map</Link>
      </section>
    );

  return (
    <section className="neighborhood-page" aria-label="Playable neighborhood">
      <h1 className="sr-only">
        {district ? `${area.name} neighbourhood` : "Explore the neighbourhoods"}
      </h1>

      {connectionState === "wrong-area" || !district ? (
        <div className="neighborhood-message" role="status">
          <strong>This destination is not available for walking yet.</strong>
          <span>
            This location does not have a supported neighborhood layout. Choose an eligible
            destination from the city map.
          </span>
          <Link to="/map">Open the city map</Link>
          <HomeLink>Go to your home entrance</HomeLink>
        </div>
      ) : (
        <div className="neighborhood-world-card">
          <Dialog open={garageOpen} onOpenChange={setGarageOpen}>
            <DialogContent className="max-h-[80dvh] overflow-y-auto sm:max-w-md">
              <DialogTitle>Your garage</DialogTitle>
              <DialogDescription>Select an owned vehicle to display in your compound. This does not change ownership or start driving.</DialogDescription>
              {compoundVehicles.isPending ? <p role="status">Loading owned vehicles…</p> : compoundVehicles.isError ? (
                <div><p role="alert">Could not load owned vehicles.</p><button type="button" onClick={() => void compoundVehicles.refetch()}>Retry</button></div>
              ) : ownedGarageModels.length === 0 ? <p>Your garage is empty. Vehicles purchased at PrimeRide will appear here.</p> : (
                <div role="group" aria-label="Owned vehicle selection" className="grid gap-2">
                  {[...new Set(ownedGarageModels)].map((id) => (
                    <button key={id} type="button" aria-pressed={parkedModelId === id}
                      className="rounded-full border border-edge px-4 py-3 text-left aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                      onClick={() => setGarageModelId(id)}>
                      {getShowroomModels("car-dealership").find((model) => model.id === id)?.label ?? id}
                      {parkedModelId === id ? " · Parked" : ""}
                    </button>
                  ))}
                </div>
              )}
            </DialogContent>
          </Dialog>
          <details name="neighborhood-hud-tools" className="neighborhood-active-goal" onToggle={(event) => { if (event.currentTarget.open) setPeopleOpen(false); }}>
            <summary title="Active goal / task"><Target size={17} aria-hidden="true" /><span>Goals</span></summary>
            <ActiveGoalSummary />
          </details>
          <details name="neighborhood-hud-tools" className="neighborhood-marker-filters" onToggle={(event) => { if (event.currentTarget.open) setPeopleOpen(false); }}>
            <summary aria-label="Location filters" title="Location filters"><Layers size={19} aria-hidden="true" /></summary>
            <fieldset>
              <legend className="sr-only">Visible location labels</legend>
              {([{ kind: "home", label: "Residential" }, { kind: "market", label: "Venues" }, { kind: "work", label: "Jobs" }] as const).map(({ kind, label }) => (
                <label key={kind}>
                  <input type="checkbox" checked={markerKinds.includes(kind)} onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setMarkerKinds((current) => checked ? [...current, kind] : current.filter((value) => value !== kind));
                  }} />
                  {label}
                </label>
              ))}
              <label><input type="checkbox" checked={showLandmarks} onChange={(event) => setShowLandmarks(event.currentTarget.checked)} />Landmarks</label>
            </fieldset>
          </details>
          {connectionState === "connected" && !hasWalked && (
            <div className="neighborhood-walk-hint" aria-label="Movement instruction">
              Tap the ground or a zone to walk
            </div>
          )}
          {loadingStage && !scene && connectionState !== "unavailable" && (
            <div className="neighborhood-loading-overlay">
              <WorldLoadingIndicator
                presentation="screen"
                title={loadingStage.title}
                detail={loadingStage.detail}
                action={
                  loadingStage.retry ? (
                    <button
                      type="button"
                      className="world-loading-retry"
                      onClick={() => setConnectionAttempt((current) => current + 1)}
                    >
                      Retry now
                    </button>
                  ) : undefined
                }
              />
            </div>
          )}
          {connectionState !== "connected" && (
            <details name="neighborhood-hud-tools" className="neighborhood-connection-notice" onToggle={(event) => { if (event.currentTarget.open) setPeopleOpen(false); }}>
              <summary title={connectionState === "unavailable" ? "Connection unavailable" : "Connecting to the streets"}>
                {connectionState === "unavailable" ? <WifiOff size={17} aria-hidden="true" /> : <Wifi size={17} aria-hidden="true" />}
                <span role="status">{connectionState === "unavailable" ? "Offline" : "Connecting…"}</span>
              </summary>
              <p>
                {connectionState === "unavailable"
                  ? connectionError
                  : "Your destination is open. Movement becomes available when the server connects."}
              </p>
              {connectionState === "unavailable" && (
                <button
                  type="button"
                  onClick={() => setConnectionAttempt((current) => current + 1)}
                >
                  Retry connection
                </button>
              )}
              <Link to="/map">City map</Link>
            </details>
          )}
          {district && (
            <>
              <div className="neighborhood-stage">
                <Suspense fallback={null}>
                  {(commuting ||
                    (pendingTargetId !== null && pendingTargetId === workEntrance?.id)) && (
                    <div className="commute-banner" role="status">
                      Heading to work
                    </div>
                  )}
                  <R3FNeighborhoodSurface
                    key={currentLocation?.id}
                    onGroundTap={connectionState === "connected" ? tapGround : () => {}}
                    nearbyActions={anyModalOpen ? null : sceneNearbyActions}
                    district={district}
                    gameTime={worldClock.data}
                    markerKinds={markerKinds}
                    showLandmarks={showLandmarks}
                    players={scenePlayers}
                    npcs={activeNpcs}
                    selfSessionId={sessionId ?? ""}
                    homeTypeId={homeTypeId}
                    compoundOwnedModelId={homeTypeId ? parkedModelId : null}
                    zoom={zoom}
                    onZoomChange={setZoom}
                    onFollowStateChange={handleFollowState}
                    groundTarget={groundTarget}
                    plannedRoute={groundTarget ? autoWalkRouteRef.current?.route : undefined}
                    commuteTarget={
                      commuting ||
                      (pendingTargetId !== null && pendingTargetId === workEntrance?.id)
                        ? (workEntrance ?? null)
                        : null
                    }
                    onScene={handleScene}
                    interactionTargets={connectionState === "connected" ? interactionTargets : []}
                    onSelectTarget={connectionState === "connected" ? selectWorldTarget : () => {}}
                    onNpcArrive={(id, x, y) =>
                      setNpcPositionOverrides((current) => {
                        const previous = current[id];

                        if (previous?.x === x && previous?.y === y) {
                          return current;
                        }

                        return {
                          ...current,
                          [id]: { x, y },
                        };
                      })
                    }
                    nearbyZoneId={nearbyZoneMatch?.zone.id ?? null}
                    targetedZoneId={zoneState.pendingZoneId}
                    zoneNpcs={zoneNpcs}
                    nearbyZoneNpcId={nearbyZoneNpcMatch?.npc.id ?? null}
                    targetedZoneNpcId={zoneState.pendingZoneId}
                    onSelectZone={connectionState === "connected" ? selectZoneTarget : () => {}}
                    onSelectZoneNpc={connectionState === "connected" ? selectZoneTarget : () => {}}
                    onSelectFeature={(label) => setFeatureLabel(label)}
                    onHoverZone={(id) => dispatchZone(setHoveredZoneId(id))}
                  />
                </Suspense>
                {featureLabel && (
                  <div
                    role="dialog"
                    aria-label={`${featureLabel} details`}
                    className="fixed bottom-4 left-4 z-30 max-h-[70dvh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border-2 border-edge bg-background/95 p-3 text-sm shadow-lg"
                  >
                    <h2 className="font-bold">{featureLabel}</h2>
                    <p className="mt-1 text-muted-foreground">
                      {currentLocation?.name ?? "This district"} plans {featureLabel.toLowerCase()}{" "}
                      here.
                    </p>
                    <FeatureTravelPanel
                      featureLabel={featureLabel}
                      currentLocationId={currentLocation?.id}
                      locations={locationsQuery.data ?? []}
                      character={characterQuery.data}
                      cash={walletQuery.data?.balance}
                      navigate={navigate}
                      queryClient={queryClient}
                    />
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        className="font-semibold underline"
                        onClick={() => setFeatureLabel(null)}
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {(activeNpcs.length > 0 || zoneNpcs.length > 0) && (
                <button
                  type="button"
                  className="neighborhood-people-toggle"
                  aria-expanded={peopleOpen}
                  aria-controls="neighborhood-people-panel"
                  onClick={(event) => {
                    if (!peopleOpen) {
                      const page = event.currentTarget.closest(".neighborhood-page");
                      page?.querySelectorAll<HTMLDetailsElement>('details[name="neighborhood-hud-tools"][open]').forEach((panel) => { panel.open = false; });
                    }
                    setPeopleOpen(!peopleOpen);
                  }}
                >
                  <Users size={16} aria-hidden="true" />
                  People · {activeNpcs.length + zoneNpcs.length}
                </button>
              )}
              {(activeNpcs.length > 0 || zoneNpcs.length > 0) && peopleOpen && (
                <section
                  id="neighborhood-people-panel"
                  className="neighborhood-people"
                  aria-label="People in this neighbourhood"
                >
                  <div className="neighborhood-people-heading">
                    <strong>People around here</strong>
                    <span>Tap anyone to walk over &amp; chat</span>
                  </div>
                  <div className="neighborhood-people-list">
                    {zoneNpcs.map((zNpc) => {
                      const isNearby = nearbyZoneNpcMatch?.npc.id === zNpc.id;
                      return (
                        <button
                          key={zNpc.id}
                          type="button"
                          className="neighborhood-person"
                          onClick={() => {
                            setPeopleOpen(false);
                            selectZoneTarget(zNpc.id);
                          }}
                        >
                          <span className="neighborhood-person-copy">
                            <strong>{zNpc.name}</strong>
                            <span>
                              {zNpc.role} · {zNpc.zoneTag.replace("_", " ")}
                            </span>
                          </span>
                          <span className="neighborhood-person-action">
                            {isNearby ? "Chat" : "Walk over"}
                          </span>
                        </button>
                      );
                    })}
                    {activeNpcs.map((npc) => {
                      const isNearby = nearbyObject?.id === npc.id;
                      return (
                        <button
                          key={npc.id}
                          type="button"
                          className="neighborhood-person"
                          onClick={() => selectWorldTarget(npc.id)}
                          disabled={npc.isMoving || !npc.available}
                          aria-label={
                            isNearby
                              ? `Talk with ${npc.name}, ${npc.activity}`
                              : `${npc.name}, ${npc.activity}. Move closer to interact`
                          }
                        >
                          <span className="neighborhood-person-copy">
                            <strong>{npc.name}</strong>
                            <span>
                              {npc.role} · {npc.activity}
                            </span>
                          </span>
                          <span className="neighborhood-person-action">
                            {npc.isMoving
                              ? "On the move"
                              : !npc.available
                                ? "Resting"
                                : isNearby
                                  ? "Talk"
                                  : "Move closer"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
              {enterHome.isError && (
                <p className="neighborhood-error" role="alert">
                  {enterHome.error.message}
                </p>
              )}
              {(homeQuery.isError || homeLocationQuery.isError) && (
                <p className="neighborhood-error" role="alert">
                  Your home information could not be loaded. Movement is available, but home entry
                  is temporarily disabled.
                </p>
              )}
              {(npcQuery.isError ||
                placesQuery.isError ||
                shopItemsQuery.isError ||
                jobsQuery.isError) && (
                <p className="neighborhood-error" role="alert">
                  Some nearby interactions could not be loaded.{" "}
                  {npcQuery.error?.message ??
                    placesQuery.error?.message ??
                    shopItemsQuery.error?.message ??
                    jobsQuery.error?.message}
                </p>
              )}
              {(npcQuery.isLoading ||
                placesQuery.isLoading ||
                shopItemsQuery.isLoading ||
                jobsQuery.isLoading) && (
                <p className="neighborhood-loading" role="status">
                  Checking for supported nearby interactions...
                </p>
              )}
              <Dialog open={activePanel !== null} onOpenChange={closeInteraction}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
                  <DialogTitle>
                    {activePanel === "npc"
                      ? (selectedNpc?.name ?? "Neighbour")
                      : (selectedBuildingName ?? currentLocation?.name ?? "Nearby services")}
                  </DialogTitle>
                  <DialogDescription>
                    {activePanel === "npc"
                      ? selectedNpc
                        ? `${selectedNpc.role} · ${selectedNpc.activity}`
                        : "This neighbour is no longer available here."
                      : "Choose a service supported by this location. Close this panel to return to the same spot."}
                  </DialogDescription>
                  {activePanel === "business" && (
                    <>
                      {businessView === "actions" && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {hasSelectedVenueInterior && (
                            <button
                              type="button"
                              className="neighborhood-action-card"
                              onClick={() => setBusinessView("interior")}
                            >
                              <DoorOpen size={18} aria-hidden="true" />
                              Explore venue interior
                            </button>
                          )}
                          {activityLandmarkId && (
                            <a
                              className="neighborhood-action-card"
                              href={
                                "/map?landmark=" +
                                encodeURIComponent(activityLandmarkId) +
                                "&details=1"
                              }
                            >
                              <Landmark size={18} aria-hidden="true" />
                              View official place activities
                            </a>
                          )}
                          {hasSelectedShopOffers && (
                            <button
                              type="button"
                              className="neighborhood-action-card"
                              onClick={() => setBusinessView("shops")}
                            >
                              <Store size={18} aria-hidden="true" />
                              Browse {selectedBuildingName ?? "local"} shop offers
                            </button>
                          )}
                          {selectedShopSlug === null && (
                            <p className="text-sm text-muted-foreground">
                              This stall does not have its own server-backed shop catalogue yet.
                              Browse the main Oja-Oba stalls for the currently available market
                              offers.
                            </p>
                          )}
                          {hasBankServices && (
                            <button
                              type="button"
                              className="neighborhood-action-card"
                              onClick={() => setBusinessView("bank")}
                            >
                              <Landmark size={18} aria-hidden="true" />
                              Access bank services
                            </button>
                          )}
                          {!hasShopOffers && hasLocalBusinesses && (
                            <p className="text-sm text-muted-foreground">
                              This location has shops, but no purchasable offers are available in
                              the existing shop catalog.
                            </p>
                          )}
                        </div>
                      )}
                      {businessView === "interior" && currentLocation && (
                        <>
                          <button
                            type="button"
                            className="neighborhood-map-link w-fit"
                            onClick={() => setBusinessView("actions")}
                          >
                            Exit to the neighborhood
                          </button>
                          <LocationVenueScene
                            slug={currentLocation.slug}
                            locationName={currentLocation.name}
                            {...(hasBankServices
                              ? { onBankServices: () => setBusinessView("bank") }
                              : {})}
                            {...(hasSelectedShopOffers
                              ? { onBrowseMarket: () => setBusinessView("shops") }
                              : {})}
                          />
                        </>
                      )}
                      {businessView === "shops" && (
                        <>
                          <button
                            type="button"
                            className="neighborhood-map-link w-fit"
                            onClick={() => setBusinessView("actions")}
                          >
                            Back to building actions
                          </button>
                          <MarketPage embedded shopSlug={selectedShopSlug ?? null} />
                        </>
                      )}
                      {businessView === "bank" && (
                        <>
                          <button
                            type="button"
                            className="neighborhood-map-link w-fit"
                            onClick={() => setBusinessView("actions")}
                          >
                            Back to building actions
                          </button>
                          <PhoneBankApp />
                        </>
                      )}
                    </>
                  )}
                  {activePanel === "work" && (
                    <>
                      {workView === "actions" ? (
                        <>
                          {hasVenueInterior && (
                            <button
                              type="button"
                              className="neighborhood-action-card mb-4"
                              onClick={() => setWorkView("interior")}
                            >
                              <DoorOpen size={18} aria-hidden="true" />
                              Explore workplace interior
                            </button>
                          )}
                          <JobsPage
                            workplaceArrival={workplaceArrival}
                            onWorkActivity={setWorkActivityPending}
                          />
                        </>
                      ) : currentLocation ? (
                        <>
                          <button
                            type="button"
                            className="neighborhood-map-link w-fit"
                            onClick={() => setWorkView("actions")}
                          >
                            Exit to the neighborhood
                          </button>
                          <LocationVenueScene
                            slug={currentLocation.slug}
                            locationName={currentLocation.name}
                            {...(selectedShopSlug !== undefined
                              ? { shopSlug: selectedShopSlug }
                              : {})}
                          />
                        </>
                      ) : null}
                    </>
                  )}
                  {activePanel === "npc" && selectedNpc && (
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        {selectedNpc.name} is {selectedNpc.activity}. Conversations are checked by
                        the game server for this location and time.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {npcActions
                          .filter(({ action }) => eligibleNpcActions.includes(action))
                          .map(({ action, label }) => (
                            <button
                              key={action}
                              type="button"
                              className="neighborhood-action-card"
                              disabled={npcInteraction.isPending || !canInteractWithNpc}
                              onClick={() => {
                                if (
                                  !canInteractWithNpc ||
                                  npcInteraction.isPending ||
                                  !eligibleNpcActions.includes(action)
                                )
                                  return;
                                npcInteraction.mutate({
                                  npcId: selectedNpc.id,
                                  action,
                                  requestId: crypto.randomUUID(),
                                });
                              }}
                            >
                              <MessageCircle size={17} aria-hidden="true" />
                              {npcInteraction.isPending ? "Speaking..." : label}
                            </button>
                          ))}
                      </div>
                      {npcDialogue && (
                        <p className="rounded-lg bg-muted/50 p-3 text-sm" aria-live="polite">
                          {npcDialogue}
                        </p>
                      )}
                      {npcInteraction.error && (
                        <p className="text-sm text-destructive" role="alert">
                          {npcInteraction.error.message}
                        </p>
                      )}
                    </div>
                  )}
                </DialogContent>
              </Dialog>
              <NeighborhoodZoneModal
                open={zoneModalOpen}
                onOpenChange={(open) => {
                  if (!open) dispatchZone(closeZoneInteraction());
                }}
                zone={activeZoneSpec}
                npc={activeZoneNpc}
                pocketBalance={pocketBalance}
                bankBalance={bankBalance}
                needs={effectiveNeeds}
                currentLocationId={currentLocation?.id}
                currentLocationSlug={currentLocation?.slug}
                npcTip={zoneState.lastNpcTip}
                onNpcTipSelect={handleNpcTipSelect}
              />
              <div className="neighborhood-controls-row">
                {requestedWorkplace === currentLocation?.slug &&
                  connectionState === "connected" &&
                  workEntrance &&
                  !anyModalOpen &&
                  !commuting &&
                  pendingTargetId !== workEntrance.id && (
                    <button
                      type="button"
                      className="neighborhood-map-link"
                      onClick={() => setApproachAttempt((attempt) => attempt + 1)}
                    >
                      {atWorkplaceEntrance ? "Open workplace" : "Retry workplace approach"}
                    </button>
                  )}
                {connectionState === "connected" && !anyModalOpen && (
                  <PlayerMovementControls
                    keyboardEnabled={false}
                    following={cameraFollow.following}
                    automaticFollowing={cameraFollow.automatic}
                    onDirectionChange={(next) => {
                      if (next.size > 0) {
                        autoWalkRouteRef.current = null;
                        groundTargetRef.current = null;
                        setGroundTarget(null);
                        setPendingTargetId(null);
                        dispatchZone(setPendingZoneId(null));
                        setHomeBound(false);
                        setHasWalked(true);
                      }
                      directionsRef.current = next;
                      setDirections(next);
                    }}
                    onFollowChange={(enabled) => scene?.setFollow(enabled)}
                  />
                )}
                {district?.personalHome && homeObject && connectionState === "connected" && (
                  <button
                    type="button"
                    className="neighborhood-go-home"
                    disabled={enteringHome || homeBound}
                    onClick={walkToCompound}
                  >
                    Walk to home entrance
                  </button>
                )}
                {homeTypeId && (
                  <button
                    type="button"
                    className="neighborhood-go-home"
                    disabled={enteringHome || homeBound}
                    aria-busy={enteringHome || homeBound}
                    onClick={() => activateHome()}
                  >
                    <Home size={18} aria-hidden="true" />
                    {enteringHome || homeBound ? "Going home…" : "Go home"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        Camera zoom {Math.round(zoom * 100)} percent.
      </p>
    </section>
  );
}
