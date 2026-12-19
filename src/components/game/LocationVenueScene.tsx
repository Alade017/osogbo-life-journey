import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import type { Appearance } from "@/game/avatar-appearance";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { FixtureActionRing } from "@/components/game/FixtureActionRing";
import { VenueActivitiesSheet } from "@/components/game/VenueActivitiesSheet";
import { SceneObjectSheet } from "@/components/game/SceneObjectSheet";
import {
  sceneActionReceipt,
  sceneObjectActions,
  sceneSheetSubtitle,
  type SceneAction,
} from "@/lib/scene-object-actions";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import {
  fixtureViewActions,
  isDoubleTap,
  type FixtureViewAction,
} from "@/lib/venue-fixture-actions";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { foodPopulationPortal, foodVenueShopAccess } from "@/game/npc-population-food-execution";
import { PopulationVenueActors } from "@/components/3d/PopulationVenueActors";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import { Link } from "@tanstack/react-router";
import { BANK_INTERIORS } from "@/game/bank-interiors";
import {
  allowedTravelModes,
  TRAVEL_MODES,
  TRAVEL_MODE_DETAILS,
  type TravelMode,
} from "@/lib/transport-service";
import { useOwnsCar } from "@/hooks/use-owns-car";
import { transportMapHref } from "@/lib/transport-park";
import {
  Component,
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";

import { venueSceneLoaders } from "./venue-scene-loaders";

const CivicServiceScene = lazy(venueSceneLoaders.civic);
const BankInteriorScene = lazy(venueSceneLoaders.bank);
const TransitParkScene = lazy(venueSceneLoaders.transport);
const ArtCraftGalleryVenue = lazy(venueSceneLoaders.artCraftGallery);
const UniosunCampusVenue = lazy(venueSceneLoaders.uniosunCampus);
const OkeBaaleHqVenue = lazy(venueSceneLoaders.civicHq);
const ElectronicsWorldVenue = lazy(venueSceneLoaders.electronicsWorld);
const FreedomParkVenue = lazy(venueSceneLoaders.freedomPark);
const FireRescueHqVenue = lazy(venueSceneLoaders.fireRescueHq);
const OsunHighCourtVenue = lazy(venueSceneLoaders.osunHighCourt);
const HardwareDepotVenue = lazy(venueSceneLoaders.hardwareDepot);
const ElectronicsDepotVenue = lazy(venueSceneLoaders.electronicsDepot);
const DrinksDepotVenue = lazy(venueSceneLoaders.drinksDepot);
const FabricMillVenue = lazy(venueSceneLoaders.fabricMill);
const EastTransitTerminalVenue = lazy(venueSceneLoaders.eastTransitTerminal);
const HealthcareScene = lazy(venueSceneLoaders.healthcare);
const EleganceTechHubVenue = lazy(venueSceneLoaders.eleganceTechHub);
const WorkplaceScene = lazy(venueSceneLoaders.workplace);
const RetailInteriorScene = lazy(venueSceneLoaders.retail);
const RiversideFoodCourtVenue = lazy(venueSceneLoaders.riversideFoodCourt);
const BukaCompoundVenue = lazy(venueSceneLoaders.bukaCompound);
const BukaInteriorScene = lazy(venueSceneLoaders.food);
const MarketTradingHall = lazy(venueSceneLoaders.market);
const CommunityEventCentreVenue = lazy(venueSceneLoaders.communityEventCentre);
const YouthArtsCentreVenue = lazy(venueSceneLoaders.artsCentre);
const OjaObaMarketVenue = lazy(venueSceneLoaders.ojaObaMarket);
const FishMarketVenue = lazy(venueSceneLoaders.fishMarket);
const StadiumVenue = lazy(venueSceneLoaders.stadium);
const CommunitySportsGroundVenue = lazy(venueSceneLoaders.sportsGround);
const LanternClubVenue = lazy(venueSceneLoaders.nightclub);
const FuelAndGoVenue = lazy(venueSceneLoaders.fuelStation);
const DealershipVenue = lazy(venueSceneLoaders.dealership);
const LagoonHotelVenue = lazy(venueSceneLoaders.hotel);
const CinemaStarVenue = lazy(venueSceneLoaders.cinema);
const PostOfficeVenue = lazy(venueSceneLoaders.postOffice);
const OldTownLibraryVenue = lazy(venueSceneLoaders.library);
const CommunityPharmacyVenue = lazy(venueSceneLoaders.pharmacy);
const VeterinaryClinicVenue = lazy(venueSceneLoaders.veterinaryClinic);
const SpecialistHospitalVenue = lazy(venueSceneLoaders.specialistHospital);
const BeautySpaVenue = lazy(venueSceneLoaders.beautySpa);
const ClinicVenue = lazy(venueSceneLoaders.clinic);
const AtaojaStationVenue = lazy(venueSceneLoaders.ataojaStation);
const SalonTailorVenue = lazy(venueSceneLoaders.salonTailor);
const OsunMallVenue = lazy(venueSceneLoaders.mall);
const WorshipVenue = lazy(venueSceneLoaders.worship);
const SchoolCampusVenue = lazy(venueSceneLoaders.campus);
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting, WorldMaterial } from "@/components/3d/WorldScene";
import { WorldLoadingIndicator } from "@/components/game/WorldLoadingIndicator";
import {
  getLocationVenueDesign,
  isTradingOpen,
  type VenueFixture,
  type LocationVenueDesign,
} from "@/lib/location-venue-designs";
import { VenueEnvironment } from "@/components/3d/VenueEnvironment";
import { VenueFurnitureModel } from "@/components/3d/VenueFurniture";
import { useTradingClock } from "@/hooks/use-world-clock";
import { venueIsOpen } from "@/game/venue-trading-hours";
import { VenueClosedDialog } from "./VenueClosedDialog";
import { VENUE_FURNITURE } from "@/lib/venue-furniture-assets";
import {
  getFurnitureKey,
  summarizeFurnitureReadiness,
  type FurnitureResult,
} from "@/lib/venue-furniture-readiness";
import {
  getFurnitureResults,
  registerFurniture,
  reportFurnitureResult,
  unregisterFurniture,
  type FurnitureRegistry,
  type FurnitureRegistration,
} from "@/lib/venue-furniture-lifecycle";
import { VenueFurnitureStatus } from "./VenueFurnitureStatus";
import { getVenueSceneIdentity } from "@/lib/venue-scene-identity";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { venueNavigation } from "@/game/venue-navigation";
import { marketNavigation } from "@/game/market-navigation";
import { createEmbeddedBankNavigation } from "@/game/embedded-bank-navigation";
import { workplaceNavigation, workplaceSpawn } from "@/game/workplace-navigation";
import { civicServiceNavigation, CIVIC_SERVICE_SPAWN } from "@/game/civic-service-navigation";
import { transitParkNavigation, TRANSIT_PARK_SPAWN } from "@/game/transit-park-navigation";
import { foodVenueNavigation } from "@/game/food-venue-navigation";
import { riversideHallNavigation } from "@/game/riverside-food-court";
import { retailNavigation } from "@/game/retail-navigation";
import { environmentNavigation, environmentStageToModel } from "@/game/environment-navigation";

const SCENE_START_TIMEOUT_MS = 5_000;

function getVenuePlayerSpawn(
  width: number,
  depth: number,
  fixtures: readonly VenueFixture[],
): [number, number, number] {
  const xLimit = Math.max(0.8, width / 2 - 0.85);
  const zLimit = Math.max(0.8, depth / 2 - 0.85);
  const candidates: Array<[number, number]> = [];
  for (const z of [zLimit, zLimit - 0.9, zLimit - 1.8, 0.4, -0.4]) {
    for (const x of [0, -0.9, 0.9, -1.8, 1.8]) {
      if (Math.abs(x) <= xLimit) candidates.push([x, Math.max(-zLimit, z)]);
    }
  }
  const clearance = (point: [number, number]) =>
    fixtures.reduce((nearest, fixture) => {
      const dx = point[0] - fixture.position[0];
      const dz = point[1] - fixture.position[1];
      return Math.min(nearest, Math.hypot(dx, dz));
    }, Number.POSITIVE_INFINITY);
  const preferred = candidates.find((point) => clearance(point) >= 1.35);
  const selected =
    preferred ??
    candidates.reduce((best, point) => (clearance(point) > clearance(best) ? point : best));
  return [selected[0], 0.06, selected[1]];
}

const FixtureModel = memo(function FixtureModel({
  fixture,
  active,
  accentColor,
  onSelect,
  onRegister,
  onResult,
  onUnregister,
  viewActions,
  onViewAction,
}: {
  fixture: VenueFixture;
  active: boolean;
  accentColor: string;
  viewActions: readonly FixtureViewAction[];
  onViewAction: (action: FixtureViewAction) => void;
  onSelect: (fixtureId: string) => void;
  onRegister: (key: string, registration: FurnitureRegistration) => void;
  onResult: (key: string, token: symbol, result: FurnitureResult) => void;
  onUnregister: (key: string, token: symbol) => void;
}) {
  const [x, z] = fixture.position;
  const furnitureKey = getFurnitureKey(fixture);
  const supported = Boolean(VENUE_FURNITURE[fixture.kind]);
  const [token] = useState(() => Symbol("venue-furniture"));
  const latestResult = useRef<FurnitureResult | undefined>(undefined);

  const handleReady = useCallback(() => {
    latestResult.current = "ready";
    onResult(furnitureKey, token, "ready");
  }, [furnitureKey, token, onResult]);

  const handleError = useCallback(() => {
    latestResult.current = "failed";
    onResult(furnitureKey, token, "failed");
  }, [furnitureKey, token, onResult]);

  useEffect(() => {
    if (!supported) return;
    onRegister(furnitureKey, {
      token,
      ...(latestResult.current !== undefined ? { result: latestResult.current } : {}),
    });
    return () => {
      onUnregister(furnitureKey, token);
    };
  }, [furnitureKey, supported, token, onRegister, onUnregister]);

  const handleClick = useCallback(
    (event: { stopPropagation: () => void }) => {
      event.stopPropagation();
      onSelect(fixture.id);
    },
    [onSelect, fixture.id],
  );

  if (!supported) return null;

  return (
    <group position={[x, 0, z]}>
      <VenueSceneBoundary key={furnitureKey} onError={handleError}>
        <Suspense fallback={null}>
          <VenueFurnitureModel
            kind={fixture.kind}
            active={active}
            accentColor={accentColor}
            onClick={handleClick}
          />
          <WorldSceneReady onReady={handleReady} />
          {active && <FixtureActionRing actions={viewActions} onAction={onViewAction} />}
        </Suspense>
      </VenueSceneBoundary>
    </group>
  );
});

function BasicLocationVenueScene({
  slug,
  locationName,
  design,
  onBrowseMarket,
  onBankServices,
  onExit,
  immersive = false,
  locationId,
  shopSlug,
}: {
  slug: string;
  locationId?: string | undefined;
  shopSlug?: string | null | undefined;
  locationName: string;
  design?: LocationVenueDesign;
  onBrowseMarket?: () => void;
  onBankServices?: () => void;
  onExit?: () => void;
  immersive?: boolean;
}) {
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  const { data: character } = useQuery(q.character());
  const { data: ownsCar = false } = useOwnsCar(character?.id);
  const { data: equipment } = useQuery(q.equipment());
  const playerEquipment = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const rawAppearance = character?.appearance;
  const playerAppearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const venue = useMemo(
    () => design ?? getLocationVenueDesign(slug, locationName),
    [design, slug, locationName],
  );
  const sceneKind = resolveVenueScene(slug, venue);
  const bankLayout = venue.bankInterior ? BANK_INTERIORS[venue.bankInterior] : null;
  const venueWidth = bankLayout?.width ?? venue.sceneBounds?.width ?? venue.sceneSize?.width ?? 11;
  const venueDepth = bankLayout?.depth ?? venue.sceneBounds?.depth ?? venue.sceneSize?.depth ?? 8;
  const bankNavigation = useMemo(
    () => (venue.bankInterior ? createEmbeddedBankNavigation(venue.bankInterior) : null),
    [venue.bankInterior],
  );
  const civicNavigation = useMemo(
    () => (sceneKind === "civic" ? civicServiceNavigation(venue.fixtures) : null),
    [sceneKind, venue.fixtures],
  );
  const transitNavigation = useMemo(
    () => (sceneKind === "transport" ? transitParkNavigation(venue.fixtures) : null),
    [sceneKind, venue.fixtures],
  );
  const foodNavigation = useMemo(
    () =>
      sceneKind === "food" && venue.foodInterior
        ? foodVenueNavigation(venue.foodInterior, venue.fixtures)
        : null,
    [sceneKind, venue.foodInterior, venue.fixtures],
  );
  // NPC dining entry: Riverside has its own hall geometry, kept out of the food-scene navigation.
  const dineNavigation = useMemo(
    () => (sceneKind === "riversideFoodCourt" ? riversideHallNavigation() : foodNavigation),
    [sceneKind, foodNavigation],
  );
  const population = useNpcPopulation();
  const activeLocations = population?.isActive;
  const foodFacility = useMemo(() => {
    if (!immersive || !locationId || shopSlug !== undefined || !dineNavigation || !activeLocations)
      return null;
    const matches = populationFoodFacilities(activeLocations).filter(
      (facility) =>
        !facility.zoneId &&
        facility.destination.locationSlug === slug &&
        facility.purposes.includes("dine"),
    );
    return matches.length === 1 ? (matches[0] ?? null) : null;
  }, [immersive, locationId, shopSlug, dineNavigation, activeLocations, slug]);
  const foodPortal = useMemo(
    () =>
      foodFacility && dineNavigation && population?.roadAccess
        ? foodPopulationPortal(
            foodFacility,
            population.roadAccess,
            [dineNavigation.spawn[0], dineNavigation.spawn[2]],
            dineNavigation.canWalk,
          )
        : null,
    [foodFacility, dineNavigation, population?.roadAccess],
  );
  const foodAccess = useMemo(
    () =>
      foodFacility && locationId && population?.foodCatalogue
        ? foodVenueShopAccess(foodFacility, locationId, population.foodCatalogue)
        : null,
    [foodFacility, locationId, population?.foodCatalogue],
  );
  const retailNav = useMemo(
    () => (sceneKind === "retail" ? retailNavigation(venue.fixtures) : null),
    [sceneKind, venue.fixtures],
  );
  const environmentNav = useMemo(
    () => (sceneKind === "environment" ? environmentNavigation(venue.fixtures) : null),
    [sceneKind, venue.fixtures],
  );
  const genericNav = useMemo(
    () =>
      sceneKind === "generic" ? venueNavigation(venue.fixtures, venueWidth, venueDepth) : null,
    [sceneKind, venue.fixtures, venueWidth, venueDepth],
  );
  const playerSpawn = useMemo(
    () =>
      sceneKind === "food" && foodNavigation
        ? foodNavigation.spawn
        : sceneKind === "environment" && environmentNav
          ? ([environmentNav.spawn[0], 0.06, environmentNav.spawn[1]] as [number, number, number])
          : sceneKind === "market"
            ? ([0, 0.06, 3.25] as [number, number, number])
            : sceneKind === "bank" && venue.bankInterior
              ? (bankNavigation?.spawn ??
                getVenuePlayerSpawn(venueWidth, venueDepth, venue.fixtures))
              : sceneKind === "workplace"
                ? ([workplaceSpawn[0], 0.06, workplaceSpawn[1]] as [number, number, number])
                : sceneKind === "civic"
                  ? ([CIVIC_SERVICE_SPAWN[0], 0.06, CIVIC_SERVICE_SPAWN[1]] as [
                      number,
                      number,
                      number,
                    ])
                  : sceneKind === "transport"
                    ? ([TRANSIT_PARK_SPAWN[0], 0.06, TRANSIT_PARK_SPAWN[1]] as [
                        number,
                        number,
                        number,
                      ])
                    : getVenuePlayerSpawn(venueWidth, venueDepth, venue.fixtures),
    [
      sceneKind,
      bankNavigation,
      environmentNav,
      foodNavigation,
      venueWidth,
      venueDepth,
      venue.fixtures,
    ],
  );
  const walker = useVenueMovement(slug, playerSpawn);
  const navigation = useMemo(
    () =>
      sceneKind === "food" && foodNavigation
        ? foodNavigation
        : sceneKind === "retail" && retailNav
          ? retailNav
          : sceneKind === "environment" && environmentNav
            ? environmentNav
            : sceneKind === "market"
              ? marketNavigation(venue.fixtures)
              : sceneKind === "bank" && venue.bankInterior
                ? { ...bankNavigation!.navigation, approach: bankNavigation!.approach }
                : sceneKind === "workplace"
                  ? workplaceNavigation(venue.fixtures)
                  : sceneKind === "civic"
                    ? civicNavigation!
                    : sceneKind === "transport"
                      ? transitNavigation!
                      : venueNavigation(venue.fixtures, venueWidth, venueDepth),
    [
      sceneKind,
      bankNavigation,
      civicNavigation,
      transitNavigation,
      foodNavigation,
      retailNav,
      environmentNav,
      venue.fixtures,
      venueWidth,
      venueDepth,
    ],
  );
  const trading = useTradingClock();
  // Shops with trading hours show their shutter open or closed for the real Lagos hour.
  const shutterOpen = venue.environment?.trading
    ? isTradingOpen(trading.hour, venue.environment.trading)
    : undefined;
  const [preferredMode, setPreferredMode] = useState<TravelMode | null>(null);
  const [selectedFixture, setSelectedFixture] = useState(venue.fixtures[0]?.id ?? "");
  const [arrivedFixture, setArrivedFixture] = useState<string | null>(null);
  const [movementMessage, setMovementMessage] = useState("Choose a feature to approach it.");
  const [venueSheetOpen, setVenueSheetOpen] = useState(false);
  const [fixtureViewText, setFixtureViewText] = useState("");
  // Scene objects: a tapped seat or reception counter opens its action sheet.
  const [sheetFixtureId, setSheetFixtureId] = useState<string | null>(null);
  const [seatedFixtureId, setSeatedFixtureId] = useState<string | null>(null);
  const [sitRequestId, setSitRequestId] = useState<string | null>(null);
  const [sceneReceipt, setSceneReceipt] = useState("");
  const handleViewAction = useCallback((action: FixtureViewAction) => {
    setFixtureViewText(action.text);
  }, []);
  const lastFloorTap = useRef(0);
  // The map place this venue belongs to, whose activities the venue sheet lists.
  const activityLandmarkId = Object.entries(MAP_LANDMARK_LOCATION_SLUG).find(
    ([, locationSlug]) => !!locationSlug && locationSlug === slug,
  )?.[0];
  const movementRequest = useRef(0);
  const [sceneStatus, setSceneStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const cancelVenueMovement = useCallback(() => {
    ++movementRequest.current;
    walker.cancel();
    setArrivedFixture(null);
    setMovementMessage("Movement stopped.");
  }, [walker.cancel]);

  useEffect(
    () => () => {
      ++movementRequest.current;
    },
    [],
  );

  const handleExit = useCallback(() => {
    if (!onExit) return;
    cancelVenueMovement();
    if (sceneStatus === "loading") {
      setMovementMessage("The scene is still loading. Try again when it is ready.");
      return;
    }
    if (sceneStatus === "fallback") {
      onExit();
      return;
    }
    const ticket = movementRequest.current;
    const [x, , z] = walker.positionRef.current;
    const path = navigation.route([x, z], [playerSpawn[0], playerSpawn[2]]);
    if (!path) {
      setMovementMessage("The entrance route is blocked. Choose a clear point and try again.");
      return;
    }
    setMovementMessage("Walking to the entrance…");
    void walker
      .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
      .then((arrived) => {
        if (ticket !== movementRequest.current) return;
        if (arrived) onExit();
        else setMovementMessage("Departure cancelled.");
      });
  }, [
    onExit,
    cancelVenueMovement,
    sceneStatus,
    walker.positionRef,
    walker.walk,
    navigation,
    playerSpawn,
  ]);

  const [slowLoading, setSlowLoading] = useState(false);
  const [furnitureRegistry, setFurnitureRegistry] = useState<FurnitureRegistry>(() => new Map());
  const [environmentScale, setEnvironmentScale] = useState<[number, number]>([1, 1]);
  const handleEnvironmentTransform = useCallback((scaleX: number, scaleZ: number) => {
    setEnvironmentScale((current) =>
      current[0] === scaleX && current[1] === scaleZ ? current : [scaleX, scaleZ],
    );
  }, []);

  const furnitureReadiness = useMemo(() => {
    if (sceneKind !== "generic" || sceneStatus !== "ready") return null;
    return summarizeFurnitureReadiness(venue.fixtures, getFurnitureResults(furnitureRegistry));
  }, [sceneKind, sceneStatus, venue.fixtures, furnitureRegistry]);

  const handleFurnitureRegister = useCallback(
    (key: string, registration: FurnitureRegistration) => {
      setFurnitureRegistry((current) => registerFurniture(current, key, registration));
    },
    [],
  );

  const handleFurnitureResult = useCallback(
    (key: string, token: symbol, result: FurnitureResult) => {
      setFurnitureRegistry((current) => reportFurnitureResult(current, key, token, result));
    },
    [],
  );

  const handleFurnitureUnregister = useCallback((key: string, token: symbol) => {
    setFurnitureRegistry((current) => unregisterFurniture(current, key, token));
  }, []);
  const handleSceneReady = useCallback(() => {
    setSceneStatus((status) => (status === "loading" ? "ready" : status));
  }, []);
  const selected =
    venue.fixtures.find((fixture) => fixture.id === selectedFixture) ?? venue.fixtures[0];
  const handleFixtureSelect = useCallback(
    (fixtureId: string) => {
      setSelectedFixture(fixtureId);
      const tapped = venue.fixtures.find((item) => item.id === fixtureId);
      if (
        tapped &&
        sceneObjectActions({
          venueSlug: slug,
          fixtureId,
          kind: tapped.kind,
          seated: seatedFixtureId === fixtureId,
        }).length > 0
      ) {
        setSheetFixtureId(fixtureId);
        setSceneReceipt("");
      }
      // A seated player stays put until they stand up.
      if (seatedFixtureId) return;
      if (
        sceneKind !== "generic" &&
        sceneKind !== "market" &&
        sceneKind !== "bank" &&
        sceneKind !== "workplace" &&
        sceneKind !== "civic" &&
        sceneKind !== "transport" &&
        sceneKind !== "healthcare" &&
        sceneKind !== "food" &&
        sceneKind !== "retail" &&
        sceneKind !== "environment"
      )
        return;
      const fixture = venue.fixtures.find((item) => item.id === fixtureId);
      if (!fixture) return;
      const ticket = ++movementRequest.current;
      walker.cancel();
      setArrivedFixture(null);
      const [x, , z] = walker.positionRef.current;
      const path = navigation.approach([x, z], fixture);
      if (!path) {
        setMovementMessage("That feature is blocked. Try another approach.");
        return;
      }
      setMovementMessage(`Walking to ${fixture.label}…`);
      void walker
        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
        .then((arrived) => {
          if (ticket !== movementRequest.current) return;
          setArrivedFixture(arrived ? fixtureId : null);
          setMovementMessage(arrived ? `You reached ${fixture.label}.` : "Movement stopped.");
        });
    },
    [
      sceneKind,
      slug,
      seatedFixtureId,
      venue.fixtures,
      walker.cancel,
      walker.positionRef,
      walker.walk,
      navigation,
    ],
  );
  const handleSceneAction = useCallback(
    (action: SceneAction) => {
      const id = sheetFixtureId;
      if (!id) return;
      if (action.id === "sit-down") {
        if (seatedFixtureId) {
          setSceneReceipt("Stand up first.");
          return;
        }
        if (arrivedFixture === id) {
          setSeatedFixtureId(id);
          setSceneReceipt(sceneActionReceipt("sit-down"));
        } else {
          setSitRequestId(id);
          setSceneReceipt("Walking to the seat…");
          handleFixtureSelect(id);
        }
        return;
      }
      if (action.id === "stand-up") setSeatedFixtureId(null);
      setSceneReceipt(sceneActionReceipt(action.id));
    },
    [sheetFixtureId, seatedFixtureId, arrivedFixture, handleFixtureSelect],
  );
  // Sitting starts once the walk to the chair has finished.
  useEffect(() => {
    if (sitRequestId && arrivedFixture === sitRequestId) {
      setSeatedFixtureId(sitRequestId);
      setSitRequestId(null);
      setSceneReceipt(sceneActionReceipt("sit-down"));
    }
  }, [sitRequestId, arrivedFixture]);
  const sheetFixture = sheetFixtureId
    ? venue.fixtures.find((item) => item.id === sheetFixtureId)
    : undefined;
  const sheetActions = sheetFixture
    ? sceneObjectActions({
        venueSlug: slug,
        fixtureId: sheetFixture.id,
        kind: sheetFixture.kind,
        seated: seatedFixtureId === sheetFixture.id,
      })
    : [];
  const seatedFixture = seatedFixtureId
    ? venue.fixtures.find((item) => item.id === seatedFixtureId)
    : undefined;
  const seatedPosition: [number, number, number] | undefined = seatedFixture
    ? [seatedFixture.position[0], walker.position[1], seatedFixture.position[1]]
    : undefined;
  const selectedAction =
    sceneKind === "bank" && venue.bankInterior
      ? { label: "Open bank services", href: `/bank/${slug}` }
      : sceneKind === "market" || sceneKind === "retail"
        ? { label: "Browse available goods", href: "/market" }
        : sceneKind === "workplace"
          ? { label: "View jobs and shifts", href: "/jobs" }
          : sceneKind === "campus"
            ? { label: "Explore courses", href: "/education" }
            : null;

  useEffect(() => {
    setSelectedFixture((current) =>
      venue.fixtures.some((fixture) => fixture.id === current)
        ? current
        : (venue.fixtures[0]?.id ?? ""),
    );
  }, [venue]);

  useEffect(() => {
    if (sceneStatus !== "loading") {
      setSlowLoading(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowLoading(true), SCENE_START_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [sceneStatus]);

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-4 p-4 md:p-6"}
      aria-labelledby="location-venue-title"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {locationName} · venue interior
          </p>
          <h2 id="location-venue-title" className="text-2xl font-bold">
            {venue.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{venue.description}</p>
        </div>
      </header>

      <div
        data-venue-viewport
        className="relative h-64 overflow-hidden rounded-lg border border-edge bg-muted sm:h-80 md:h-[25rem]"
      >
        {sceneStatus !== "fallback" && (
          <VenueSceneBoundary resetKey={slug} onError={() => setSceneStatus("fallback")}>
            <WorldCanvas
              key={slug}
              // Stops mobile double-tap zoom so a double tap on the floor opens the venue sheet.
              style={{ touchAction: "manipulation" }}
              onSceneError={() => setSceneStatus("fallback")}
              shadows="percentage"
              frameloop="demand"
              dpr={[1, Math.min(1.25, quality.maxDpr)]}
              gl={{ antialias: false, powerPreference: "low-power" }}
              fallback={
                <p className="p-4 text-sm" role="note">
                  The scene is unavailable. Your controls remain available.
                </p>
              }
              aria-hidden="true"
            >
              <WorldCamera
                width={
                  bankLayout?.width ?? venue.sceneBounds?.width ?? venue.sceneSize?.width ?? 10
                }
                depth={bankLayout?.depth ?? venue.sceneBounds?.depth ?? venue.sceneSize?.depth ?? 7}
                stage
                target={[0, 1.2, 0]}
                zoom={1.2}
              />
              <WorldLighting size={14} />
              <Suspense fallback={null}>
                {sceneKind === "civic" && venue.civicService ? (
                  <CivicServiceScene
                    variant={venue.civicService}
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const [x, , z] = walker.positionRef.current;
                      const target = civicNavigation?.nearest(point);
                      const path = target ? civicNavigation?.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a public area.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                    floorColor={venue.floorColor}
                    wallColor={venue.wallColor}
                    accentColor={venue.accentColor}
                  />
                ) : sceneKind === "bank" && venue.bankInterior ? (
                  <BankInteriorScene
                    variant={venue.bankInterior}
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const [x, , z] = walker.positionRef.current;
                      const target = bankNavigation?.navigation.nearest(point);
                      const path = target ? bankNavigation?.navigation.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose another point.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                    floorColor={venue.floorColor}
                    wallColor={venue.wallColor}
                    accentColor={venue.accentColor}
                  />
                ) : sceneKind === "transport" ? (
                  <TransitParkScene
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onSelectMode={setPreferredMode}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const target = transitNavigation?.nearest(point);
                      const [x, , z] = walker.positionRef.current;
                      const path = target ? transitNavigation?.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a passenger area.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                  />
                ) : sceneKind === "healthcare" ? (
                  <HealthcareScene
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const path = navigation.route(
                        [walker.positionRef.current[0], walker.positionRef.current[2]],
                        point,
                      );
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a clear point.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached that spot." : "Movement stopped.",
                          );
                        });
                    }}
                  />
                ) : sceneKind === "market" ? (
                  <MarketTradingHall
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                  />
                ) : sceneKind === "workplace" ? (
                  <WorkplaceScene
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const path = navigation.route(
                        [walker.positionRef.current[0], walker.positionRef.current[2]],
                        point,
                      );
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose another point.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached that spot." : "Movement stopped.",
                          );
                        });
                    }}
                    floorColor={venue.floorColor}
                    wallColor={venue.wallColor}
                    accentColor={venue.accentColor}
                  />
                ) : sceneKind === "retail" ? (
                  <RetailInteriorScene
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const target = retailNav?.nearest(point);
                      const [x, , z] = walker.positionRef.current;
                      const path = target ? retailNav?.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a clear gallery aisle.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                    floorColor={venue.floorColor}
                    wallColor={venue.wallColor}
                    accentColor={venue.accentColor}
                  />
                ) : sceneKind === "food" && venue.foodInterior ? (
                  <BukaInteriorScene
                    variant={venue.foodInterior}
                    fixtures={venue.fixtures}
                    selected={selectedFixture}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const target = foodNavigation?.nearest(point);
                      const [x, , z] = walker.positionRef.current;
                      const path = target ? foodNavigation?.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a clear dining aisle.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                    floorColor={venue.floorColor}
                    wallColor={venue.wallColor}
                    accentColor={venue.accentColor}
                  />
                ) : sceneKind === "environment" && venue.environment ? (
                  <VenueEnvironment
                    url={venue.environment.url}
                    open={shutterOpen}
                    fixtures={venue.fixtures}
                    activeId={selectedFixture}
                    accentColor={venue.accentColor}
                    onSelect={handleFixtureSelect}
                    onWalk={(point) => {
                      const ticket = ++movementRequest.current;
                      walker.cancel();
                      setArrivedFixture(null);
                      const target = environmentNav?.nearest(point);
                      const [x, , z] = walker.positionRef.current;
                      const path = target ? environmentNav?.route([x, z], target) : null;
                      if (!path) {
                        setMovementMessage("That area is blocked. Choose a clear path.");
                        return;
                      }
                      setMovementMessage("Walking to selected point…");
                      void walker
                        .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                        .then((arrived) => {
                          if (ticket !== movementRequest.current) return;
                          setMovementMessage(
                            arrived ? "You reached the selected point." : "Movement stopped.",
                          );
                        });
                    }}
                    onTransform={handleEnvironmentTransform}
                  />
                ) : (
                  <>
                    <mesh
                      position={[0, -0.08, 0]}
                      rotation={[-Math.PI / 2, 0, 0]}
                      receiveShadow
                      onClick={(event) => {
                        event.stopPropagation();
                        if (event.delta > 5 || !genericNav) return;
                        if (seatedFixtureId) {
                          setMovementMessage("Stand up to move.");
                          return;
                        }
                        // A second tap on the floor within the window opens this venue's activities.
                        const tapTime = Date.now();
                        if (isDoubleTap(lastFloorTap.current, tapTime)) {
                          lastFloorTap.current = 0;
                          if (activityLandmarkId) setVenueSheetOpen(true);
                          return;
                        }
                        lastFloorTap.current = tapTime;
                        const target = genericNav.nearest([event.point.x, event.point.z]);
                        const current: [number, number] = [
                          walker.positionRef.current[0],
                          walker.positionRef.current[2],
                        ];
                        const path = target ? genericNav.route(current, target) : null;
                        const ticket = ++movementRequest.current;
                        walker.cancel();
                        setArrivedFixture(null);
                        if (!path) {
                          setMovementMessage("That area is blocked. Choose a clear point.");
                          return;
                        }
                        setMovementMessage("Walking to selected point…");
                        void walker
                          .walk(path.map(([px, pz]) => [px, 0.06, pz] as [number, number, number]))
                          .then((arrived) => {
                            if (ticket !== movementRequest.current) return;
                            setMovementMessage(
                              arrived ? "You reached the selected point." : "Movement stopped.",
                            );
                          });
                      }}
                    >
                      <planeGeometry args={[11, 8]} />
                      <WorldMaterial tone="tileLight" color={venue.floorColor} />
                    </mesh>
                    <mesh position={[0, 1.45, -3.95]} receiveShadow>
                      <boxGeometry args={[11, 3, 0.18]} />
                      <WorldMaterial tone="wall" color={venue.wallColor} />
                    </mesh>
                    <mesh position={[-5.42, 1.45, 0]} receiveShadow>
                      <boxGeometry args={[0.18, 3, 8]} />
                      <WorldMaterial tone="wall" color={venue.wallColor} />
                    </mesh>
                    {venue.fixtures.map((fixture) => (
                      <FixtureModel
                        key={getFurnitureKey(fixture)}
                        fixture={fixture}
                        active={fixture.id === selectedFixture}
                        accentColor={venue.accentColor}
                        onSelect={handleFixtureSelect}
                        onRegister={handleFurnitureRegister}
                        onResult={handleFurnitureResult}
                        onUnregister={handleFurnitureUnregister}
                        viewActions={fixtureViewActions(slug, fixture.id)}
                        onViewAction={handleViewAction}
                      />
                    ))}
                  </>
                )}
                {character && (
                  <WorldCharacter
                    name={character.name}
                    gender={character.gender}
                    appearance={playerAppearance}
                    equipment={playerEquipment}
                    taskPose={seatedFixtureId ? "sit" : undefined}
                    position={
                      seatedPosition ??
                      (sceneKind === "environment"
                        ? (() => {
                            const [x, z] = environmentStageToModel(
                              [walker.position[0], walker.position[2]],
                              environmentScale[0],
                              environmentScale[1],
                            );
                            return [x, walker.position[1], z] as [number, number, number];
                          })()
                        : sceneKind === "generic" ||
                            sceneKind === "market" ||
                            sceneKind === "bank" ||
                            sceneKind === "workplace" ||
                            sceneKind === "civic" ||
                            sceneKind === "transport" ||
                            sceneKind === "healthcare" ||
                            sceneKind === "food" ||
                            sceneKind === "retail"
                          ? walker.position
                          : playerSpawn)
                    }
                    facing={
                      sceneKind === "generic" ||
                      sceneKind === "market" ||
                      sceneKind === "bank" ||
                      sceneKind === "workplace" ||
                      sceneKind === "civic" ||
                      sceneKind === "transport" ||
                      sceneKind === "healthcare" ||
                      sceneKind === "food" ||
                      sceneKind === "retail" ||
                      sceneKind === "environment"
                        ? walker.facing
                        : "north"
                    }
                    animation={
                      (sceneKind === "generic" ||
                        sceneKind === "market" ||
                        sceneKind === "bank" ||
                        sceneKind === "workplace" ||
                        sceneKind === "civic" ||
                        sceneKind === "transport" ||
                        sceneKind === "healthcare" ||
                        sceneKind === "food" ||
                        sceneKind === "retail" ||
                        sceneKind === "environment") &&
                      walker.walking
                        ? "walk"
                        : "idle"
                    }
                  />
                )}
                {(sceneKind === "market" || sceneKind === "workplace") && (
                  <PopulationVenueActors
                    slug={slug}
                    kind={sceneKind}
                    fixtures={venue.fixtures}
                    entry={[playerSpawn[0], playerSpawn[2]]}
                    playerPosition={walker.positionRef}
                    reservedFixture={selectedFixture}
                    navigation={navigation}
                  />
                )}
                {sceneKind === "food" &&
                  foodNavigation &&
                  foodPortal &&
                  sceneStatus === "ready" && (
                    <PopulationVenueActors
                      slug={slug}
                      kind="food"
                      initialPortal={foodPortal}
                      foodAccess={foodAccess}
                      fixtures={venue.fixtures}
                      entry={[foodNavigation.spawn[0], foodNavigation.spawn[2]]}
                      playerPosition={walker.positionRef}
                      reservedFixture={selectedFixture}
                      navigation={foodNavigation}
                    />
                  )}
                <WorldSceneReady onReady={handleSceneReady} />
              </Suspense>
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
        {sceneStatus === "loading" && (
          <div className="absolute inset-0 grid place-items-center bg-background/70 p-4">
            <WorldLoadingIndicator
              title="Opening the venue"
              detail={
                slowLoading
                  ? "The interior is taking longer than expected."
                  : "Preparing the interior…"
              }
              action={
                <button
                  type="button"
                  className="rounded-lg border border-edge px-3 py-2 text-sm font-semibold"
                  onClick={() => setSceneStatus("fallback")}
                >
                  Continue without 3D
                </button>
              }
            />
          </div>
        )}
        {sceneStatus === "fallback" && (
          <div className="grid h-full place-items-center p-6 text-center">
            <div>
              <h3 className="font-bold">{venue.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                The scene could not load. Your controls remain available.
              </p>
            </div>
          </div>
        )}
      </div>

      <details
        data-venue-controls
        name={immersive ? "destination-panels" : undefined}
        open={!immersive}
      >
        <summary>Scene actions</summary>
        <div>
          {furnitureReadiness && (
            <VenueFurnitureStatus
              pending={furnitureReadiness.pending}
              failed={furnitureReadiness.failed}
            />
          )}

          {venue.transportPark && (
            <section aria-label="Plan a journey" className="space-y-3">
              <details>
                <summary className="cursor-pointer rounded-lg border border-edge p-3 text-sm font-semibold">
                  Preferred transport
                  {preferredMode ? " · " + TRAVEL_MODE_DETAILS[preferredMode].label : ""}
                </summary>
                <div
                  role="group"
                  aria-label="Preferred transport"
                  className="mt-2 flex flex-wrap gap-2"
                >
                  {allowedTravelModes(TRAVEL_MODES, ownsCar).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={preferredMode === mode}
                      onClick={() => setPreferredMode(mode)}
                      className="rounded-lg border border-edge bg-card px-3 py-3 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                      {TRAVEL_MODE_DETAILS[mode].label}
                    </button>
                  ))}
                </div>
              </details>
              <p className="text-sm text-muted-foreground">
                Choose a destination to check routes, transport availability and fares before
                confirming.
              </p>
              <a
                href={transportMapHref(preferredMode)}
                onClick={cancelVenueMovement}
                className="inline-flex rounded-lg border border-edge bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
              >
                Choose destination
              </a>
            </section>
          )}
          {venue.scene === "workplace" && (
            <nav aria-label="Workplace links" className="flex flex-wrap gap-2">
              <Link
                to="/jobs"
                onClick={cancelVenueMovement}
                className="rounded-lg border border-edge bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
              >
                Jobs & shifts
              </Link>
              <Link
                to="/education"
                onClick={cancelVenueMovement}
                className="rounded-lg border border-edge bg-card px-4 py-3 text-sm font-semibold"
              >
                Courses
              </Link>
            </nav>
          )}
          {venue.bankInterior && onBankServices && (
            <button
              type="button"
              onClick={() => {
                cancelVenueMovement();
                onBankServices();
              }}
              className="rounded-lg border border-edge bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
            >
              Access bank services
            </button>
          )}
          {(venue.scene === "market" || venue.retailInterior) && onBrowseMarket && (
            <button
              type="button"
              onClick={() => {
                cancelVenueMovement();
                onBrowseMarket();
              }}
              className="rounded-lg border border-edge bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
            >
              {venue.retailInterior ? "Browse shop catalogue" : "Browse market offers"}
            </button>
          )}
          {onExit && (
            <button
              type="button"
              onClick={handleExit}
              className="rounded-lg border border-edge bg-card px-3 py-2 text-sm font-semibold"
            >
              Exit venue
            </button>
          )}
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,0.8fr)]">
            <div>
              <h3 className="mb-2 text-sm font-bold">Explore a feature</h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Venue features">
                {venue.fixtures.map((fixture) => (
                  <button
                    key={fixture.id}
                    type="button"
                    aria-pressed={fixture.id === selectedFixture}
                    onClick={() => handleFixtureSelect(fixture.id)}
                    className="rounded-lg border border-edge bg-card px-3 py-2 text-sm font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={
                      fixture.id === selectedFixture
                        ? {
                            borderColor: venue.accentColor,
                            boxShadow: `inset 0 0 0 1px ${venue.accentColor}`,
                          }
                        : undefined
                    }
                  >
                    {fixture.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {(sceneKind === "generic" ||
                sceneKind === "market" ||
                sceneKind === "bank" ||
                sceneKind === "workplace" ||
                sceneKind === "civic" ||
                sceneKind === "transport" ||
                sceneKind === "healthcare" ||
                sceneKind === "food" ||
                sceneKind === "retail" ||
                sceneKind === "environment") && (
                <p className="text-xs text-muted-foreground" role="status">
                  {movementMessage}
                </p>
              )}
              {activityLandmarkId && (
                <VenueActivitiesSheet
                  open={venueSheetOpen}
                  onOpenChange={setVenueSheetOpen}
                  landmarkId={activityLandmarkId}
                />
              )}
              {sheetFixture && (
                <SceneObjectSheet
                  title={sheetFixture.label}
                  subtitle={sceneSheetSubtitle(sheetFixture.kind)}
                  actions={sheetActions}
                  receipt={sceneReceipt}
                  onAction={handleSceneAction}
                  onClose={() => setSheetFixtureId(null)}
                />
              )}
              {fixtureViewText && (
                <p className="text-sm" role="status">
                  {fixtureViewText}
                </p>
              )}
              <p className="min-h-12 rounded-lg bg-muted/50 p-3 text-sm" aria-live="polite">
                {selected?.detail}
              </p>
              {selectedAction &&
              ((sceneKind !== "generic" &&
                sceneKind !== "market" &&
                sceneKind !== "bank" &&
                sceneKind !== "workplace" &&
                sceneKind !== "retail") ||
                arrivedFixture === selectedFixture) ? (
                <a
                  href={selectedAction.href}
                  onClick={cancelVenueMovement}
                  className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {selectedAction.label}
                </a>
              ) : sceneKind === "transport" ? (
                <a
                  href={transportMapHref(preferredMode)}
                  onClick={cancelVenueMovement}
                  className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Choose destination and transport
                </a>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Information only — no direct action is configured for this feature yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}

/**
 * Closed venues still load their full scene, so the player sees the place, but a shield blocks
 * every tap on it and a dialog explains the trading hours.
 */
export function LocationVenueScene(props: Parameters<typeof OpenLocationVenueScene>[0]) {
  const trading = useTradingClock();
  const hour = trading.hour;
  const minute = trading.minute;
  const closed = !venueIsOpen(props.slug, hour);
  return (
    <>
      <OpenLocationVenueScene {...props} />
      {closed && (
        <VenueClosedDialog
          key={props.slug}
          slug={props.slug}
          name={props.locationName}
          hour={hour}
          minute={minute}
        />
      )}
      {closed && props.immersive && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[6] cursor-not-allowed bg-background/10"
        >
          <p className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-card px-3 py-1 text-xs font-semibold shadow">
            Closed right now · view only
          </p>
        </div>
      )}
    </>
  );
}

function OpenLocationVenueScene(props: {
  slug: string;
  locationName: string;
  immersive?: boolean;
  localGalleryVisit?: boolean;
  bukaFromNeighborhood?: boolean;
  /** The server location id; the Osun Mall room needs it to confirm the visitor is inside. */
  locationId?: string;
  /** A venue design supplied by the caller, such as the neighbourhood Buka interior. */
  design?: LocationVenueDesign;
  /** The shop the visitor is inside, when the venue is a sub-building stall. */
  shopSlug?: string | null;
  onBrowseMarket?: () => void;
  onBankServices?: () => void;
  onExit?: () => void;
  onOpenEvents?: () => void;
  onOpenActivities?: () => void;
  onOpenFoodMenu?: () => void;
  /** Reports the workstation the visitor has reached inside a workplace, or null. */
  onStationChange?: (stationId: string | null) => void;
}) {
  const venue = props.design ?? getLocationVenueDesign(props.slug, props.locationName);
  const sceneKind = resolveVenueScene(props.slug, venue, props.locationId);
  const sceneIdentity = getVenueSceneIdentity({
    slug: props.slug,
    locationId: props.locationId,
    shopSlug: props.shopSlug,
    sceneKind,
    venue,
  });
  const specializedFallback = (
    <SpecializedVenueFallback locationName={props.locationName} venue={venue} />
  );
  if (
    sceneKind === "drinksDepot" ||
    sceneKind === "fabricMill" ||
    sceneKind === "hardwareDepot" ||
    sceneKind === "electronicsDepot"
  ) {
    const DepotVenue = {
      drinksDepot: DrinksDepotVenue,
      fabricMill: FabricMillVenue,
      electronicsDepot: ElectronicsDepotVenue,
      hardwareDepot: HardwareDepotVenue,
    }[sceneKind];
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title={`Opening ${venue.name}`} />}>
          <DepotVenue venue={venue} immersive={Boolean(props.immersive)} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "bukaCompound") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title={`Opening ${venue.name}`} />}>
          <BukaCompoundVenue
            fromNeighborhood={Boolean(props.bukaFromNeighborhood)}
            onOpenFoodMenu={props.onOpenFoodMenu}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "eleganceTechHub") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title={`Opening ${venue.name}`} />}>
          <EleganceTechHubVenue onStationChange={props.onStationChange} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "ataojaStation") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening Ataoja Police Station" />}>
          <AtaojaStationVenue
            venue={venue}
            immersive={Boolean(props.immersive)}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "salonTailor") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening Hair Salon & Tailor" />}>
          <SalonTailorVenue
            venue={venue}
            immersive={Boolean(props.immersive)}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "mall" && props.locationId) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Entering the mall" detail="Opening the shopping hall…" />
          }
        >
          <OsunMallVenue locationId={props.locationId} locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "communityEventCentre") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening Community Event Centre" />}>
          <CommunityEventCentreVenue
            venue={venue}
            immersive={props.immersive ?? false}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "artsCentre" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the arts centre"
              detail="Preparing the courtyard…"
            />
          }
        >
          <YouthArtsCentreVenue
            locationName={props.locationName}
            onOpenEvents={props.onOpenEvents}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "ojaObaMarket" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Entering Oja-Oba Central Market" />}>
          <OjaObaMarketVenue locationId={props.locationId} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "fishMarket" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the Fish Market"
              detail="Preparing the courtyard…"
            />
          }
        >
          <FishMarketVenue locationName={props.locationName} locationId={props.locationId} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "stadium" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Entering Osogbo Township Stadium" />}>
          <StadiumVenue />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "sportsGround" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the sports ground"
              detail="Preparing the compound…"
            />
          }
        >
          <CommunitySportsGroundVenue
            locationName={props.locationName}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "nightclub" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening Lantern Club"
              detail="Preparing the dance floor…"
            />
          }
        >
          <LanternClubVenue
            locationName={props.locationName}
            hasPartyPage={Boolean(props.locationId)}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "artCraftGallery" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the gallery"
              detail="Preparing the sculpture courtyard…"
            />
          }
        >
          <ArtCraftGalleryVenue localVisit={Boolean(props.localGalleryVisit)} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "uniosunCampus" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the university campus"
              detail="Preparing the UNIOSUN main gate…"
            />
          }
        >
          <UniosunCampusVenue />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "civicHq" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the civic headquarters"
              detail="Preparing the forecourt…"
            />
          }
        >
          <OkeBaaleHqVenue />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "electronicsWorld") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening Electronics World" />}>
          <ElectronicsWorldVenue
            venue={venue}
            immersive={Boolean(props.immersive)}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "freedomPark" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening Freedom Park"
              detail="Preparing the park grounds…"
            />
          }
        >
          <FreedomParkVenue locationName={venue.name} onOpenActivities={props.onOpenActivities} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "fireRescueHq") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening the Fire and Rescue Station" />}>
          <FireRescueHqVenue
            locationName={venue.name}
            venue={venue}
            immersive={props.immersive ?? false}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "osunHighCourt") {
    return (
      <VenueSceneBoundary
        key={sceneIdentity}
        fallback={<SpecializedVenueFallback locationName={venue.name} venue={venue} />}
      >
        <Suspense fallback={<WorldLoadingIndicator title="Opening Osun High Court" />}>
          <OsunHighCourtVenue
            venue={venue}
            immersive={props.immersive ?? false}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "riversideFoodCourt") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening Riverside Food Court" />}>
          <RiversideFoodCourtVenue
            venue={venue}
            immersive={props.immersive ?? false}
            onOpenFoodMenu={props.onOpenFoodMenu}
            locationId={props.locationId}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "eastTransitTerminal" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening the terminal" detail="Preparing the bus bays…" />
          }
        >
          <EastTransitTerminalVenue
            locationName={props.locationName}
            onOpenActivities={props.onOpenActivities}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "dealership" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening PrimeRide" detail="Preparing the showroom…" />
          }
        >
          <DealershipVenue slug="car-dealership" />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "fuelStation" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening Fuel &amp; Go"
              detail="Preparing the forecourt…"
            />
          }
        >
          <FuelAndGoVenue locationName={props.locationName} locationId={props.locationId} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "hotel" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening Lagoon Hotel"
              detail="Preparing the hotel entrance…"
            />
          }
        >
          <LagoonHotelVenue locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "cinema" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening Cinema Star" detail="Preparing the cinema…" />
          }
        >
          <CinemaStarVenue locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "postOffice" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator
              title="Opening the post office"
              detail="Preparing the forecourt…"
            />
          }
        >
          <PostOfficeVenue locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "library" && props.immersive) {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening the library" detail="Preparing the forecourt…" />
          }
        >
          <OldTownLibraryVenue locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "pharmacy") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening the pharmacy" detail="Preparing the courtyard…" />
          }
        >
          <CommunityPharmacyVenue locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "veterinaryClinic") {
    return (
      <VenueSceneBoundary
        key={sceneIdentity}
        fallback={<SpecializedVenueFallback locationName={veterinaryClinic.name} venue={venue} />}
      >
        <Suspense fallback={<WorldLoadingIndicator title="Entering Osun Veterinary Clinic" />}>
          <VeterinaryClinicVenue />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "specialistHospital") {
    return (
      <VenueSceneBoundary
        key={sceneIdentity}
        fallback={<SpecializedVenueFallback locationName={specialistHospital.name} venue={venue} />}
      >
        <Suspense fallback={<WorldLoadingIndicator title="Entering Osun Specialist Hospital" />}>
          <SpecialistHospitalVenue immersive={props.immersive} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }
  if (sceneKind === "beautySpa") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense fallback={<WorldLoadingIndicator title="Opening the salon" />}>
          <BeautySpaVenue venue={venue} immersive={Boolean(props.immersive)} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "clinic") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening the clinic" detail="Preparing the rooms…" />
          }
        >
          <ClinicVenue
            slug={props.slug}
            locationName={props.locationName}
            immersive={props.immersive}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "worship") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Entering the prayer hall" detail="Preparing the hall…" />
          }
        >
          <WorshipVenue slug={props.slug} locationName={props.locationName} />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  if (sceneKind === "campus" || sceneKind === "uniosunCampus") {
    return (
      <VenueSceneBoundary key={sceneIdentity} fallback={specializedFallback}>
        <Suspense
          fallback={
            <WorldLoadingIndicator title="Opening the campus" detail="Preparing the grounds…" />
          }
        >
          <SchoolCampusVenue
            slug={props.slug}
            locationName={props.locationName}
            immersive={props.immersive}
          />
        </Suspense>
      </VenueSceneBoundary>
    );
  }

  return <BasicLocationVenueScene key={sceneIdentity} {...props} />;
}
