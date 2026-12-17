import housing from "@/data/housing.json";
import { residentialGarageLayout } from "./garage-layout";
import { RESIDENTIAL_BOUNDS } from "./residential-compound-bounds";
import { HOUSE_ROOM_SIZE } from "@/components/game/housing/house-room-contract";

/** Local presentation footprint; never used for tenancy, map positions or ownership. */
export const RESIDENTIAL_COMPOUND = {
  width: RESIDENTIAL_BOUNDS.width,
  depth: RESIDENTIAL_BOUNDS.depth,
  cameraWidth: 31,
  cameraDepth: 27,
  privateFronts: [
    { x: -10.5, z: -1.5, rotation: Math.PI / 2 },
    { x: 10.5, z: -1.5, rotation: -Math.PI / 2 },
  ],
} as const;
/** The owner's garage, sized from the car models and placed beside the home at the back left. */
export const RESIDENTIAL_GARAGE = residentialGarageLayout();
export const COMPOUND_FEATURES = [
  {
    id: "courtyard",
    label: "Courtyard seating",
    detail: "Shared outdoor seating beside the clear entrance path.",
    x: 0,
    z: 5.2,
  },
  {
    id: "water",
    label: "Water point",
    detail: "The compound water tank and tap. Inspecting this feature does not change needs.",
    x: -10,
    z: 5.5,
  },
  {
    id: "drying",
    label: "Drying area",
    detail: "A shared outdoor drying line. This inspection does not move or clean inventory items.",
    x: 10,
    z: 5.5,
  },
  {
    id: "gate",
    label: "Compound gate",
    detail: "The main pedestrian entrance to the courtyard.",
    x: 0,
    z: 10.9,
  },
  {
    id: "home-entry",
    label: "House entrances",
    detail:
      "Other residents' doors are private. Your confirmed home uses the existing home-entry flow.",
    x: 0,
    z: -1.1,
  },
  {
    id: "garage",
    label: "Garage",
    detail: "Your garage beside the home. Cars you buy at PrimeRide are parked here.",
    x: RESIDENTIAL_GARAGE.x,
    z: RESIDENTIAL_GARAGE.z,
  },
  {
    id: "wash",
    label: "Shared wash area",
    detail:
      "Shared washing facilities for the room types configured to use them. Services remain in the existing home flow.",
    x: 10,
    z: -6.5,
    sharedOnly: true,
  },
] as const;
export type CompoundFeatureId = (typeof COMPOUND_FEATURES)[number]["id"];

export function residentialHomePresentation(homeTypeId: string | null | undefined) {
  const type = housing.find((entry) => entry.id === homeTypeId);
  return type
    ? {
        id: type.id,
        name: type.name,
        floors: type.floors,
        width: HOUSE_ROOM_SIZE[type.id]?.[0] ?? 6.2,
        depth: HOUSE_ROOM_SIZE[type.id]?.[1] ?? 4.2,
        sharedFacilities: type.shared_facilities,
      }
    : null;
}
export function compoundFeatures(sharedFacilities = false, homeTypeId?: string | null) {
  const depth = homeTypeId ? HOUSE_ROOM_SIZE[homeTypeId]?.[1] : undefined;
  const homeEntryZ = depth ? -4 + depth / 2 + 0.2 : -1.1;
  return COMPOUND_FEATURES
    .filter((feature) => !("sharedOnly" in feature) || sharedFacilities)
    .map((feature) => feature.id === "home-entry" ? { ...feature, z: homeEntryZ } : feature);
}
