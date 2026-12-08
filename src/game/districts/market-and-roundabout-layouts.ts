import townData from "@/data/osogbo-town.json";
import { createDistrictLayout, type DistrictBlueprint } from "./create-district-layout";
import type { DistrictLayout, DistrictPlace, DistrictRoad } from "./district-layout";

type Frontage = Readonly<{ x: number; z: number; w: number; d: number; accessZ: number }>;

/** Physical frontage placement is authored game design, not geographic survey data.
 * Labels and landmark identities remain sourced from the existing town registry.
 */
function frontages(district: "oke-fia" | "oja-oba", placements: Record<string, Frontage>): DistrictPlace[] {
  return Object.entries(placements).map(([id, { accessZ, ...rect }]) => {
    const landmark = townData.landmarks.find((item) => item.id === id && item.districtId === district);
    if (!landmark) throw new Error(`Missing district landmark: ${district}/${id}`);
    return { ...rect, id, label: landmark.label, kind: "landmark", access: { x: rect.x, z: accessZ } };
  });
}

const okeFiaRoads: readonly DistrictRoad[] = [
  { id: "oke-fia-west-corridor", axis: "horizontal", offsetM: 0, widthM: 18, kind: "arterial" },
  { id: "oke-fia-north-corridor", axis: "vertical", offsetM: 0, widthM: 18, kind: "arterial" },
  { id: "oke-fia-business-street", axis: "horizontal", offsetM: -90, widthM: 10, kind: "street" },
  { id: "oke-fia-residential-street", axis: "horizontal", offsetM: 100, widthM: 10, kind: "street" },
  { id: "oke-fia-east-street", axis: "vertical", offsetM: 110, widthM: 10, kind: "street" },
];

const okeFia: DistrictBlueprint = {
  slug: "oke-fia",
  name: "Oke-Fia",
  sizeM: 420,
  roads: okeFiaRoads,
  places: frontages("oke-fia", {
    "lagoon-hotel": { x: -100, z: -25, w: 34, d: 24, accessZ: -6 },
    "cinema-star": { x: 58, z: -25, w: 30, d: 24, accessZ: -6 },
    "fuel-and-go": { x: -48, z: 28, w: 28, d: 24, accessZ: 6 },
    "youth-arts-centre": { x: 55, z: 28, w: 30, d: 24, accessZ: 6 },
    "neighborhood-play-park": { x: 155, z: 37, w: 46, d: 44, accessZ: 6 },
  }),
  doors: [],
  exits: [{ id: "oke-fia-west-exit", edge: "west", offsetM: 0, toDistrict: "olaiya-junction" }],
  buildings: { spacing: 36, width: 22, depth: 18, commercialRadius: 105 },
  vegetation: { spacing: 18, limit: 100 },
};

const ojaOba: DistrictBlueprint = {
  slug: "oja-oba",
  name: "Oja-Oba",
  sizeM: 400,
  roads: [
    { id: "oja-oba-market-corridor", axis: "horizontal", offsetM: 0, widthM: 16, kind: "arterial" },
    { id: "oja-oba-central-street", axis: "vertical", offsetM: 0, widthM: 12, kind: "street" },
    { id: "oja-oba-north-market-street", axis: "horizontal", offsetM: -110, widthM: 10, kind: "street" },
    { id: "oja-oba-south-market-street", axis: "horizontal", offsetM: 95, widthM: 10, kind: "street" },
    { id: "oja-oba-west-trading-street", axis: "vertical", offsetM: -120, widthM: 10, kind: "street" },
    { id: "oja-oba-east-trading-street", axis: "vertical", offsetM: 120, widthM: 10, kind: "street" },
  ],
  places: frontages("oja-oba", {
    "oja-oba-market": { x: -65, z: -42, w: 70, d: 60, accessZ: -6 },
    "mosque-square": { x: 60, z: -38, w: 50, d: 48, accessZ: -6 },
    "ataoja-police-station": { x: -70, z: 32, w: 30, d: 26, accessZ: 6 },
    "hair-salon-tailor": { x: 35, z: 20, w: 18, d: 16, accessZ: 6 },
    "community-pharmacy": { x: 80, z: 20, w: 18, d: 16, accessZ: 6 },
  }),
  doors: [],
  exits: [{ id: "oja-oba-east-exit", edge: "east", offsetM: 0, toDistrict: "olaiya-junction" }],
  buildings: { spacing: 28, width: 18, depth: 14, commercialRadius: 145 },
  vegetation: { spacing: 22, limit: 65 },
};

let okeFiaLayout: DistrictLayout | undefined;
let ojaObaLayout: DistrictLayout | undefined;

export function okeFiaDistrictLayout(): DistrictLayout {
  return okeFiaLayout ??= createDistrictLayout(okeFia);
}

export function ojaObaDistrictLayout(): DistrictLayout {
  return ojaObaLayout ??= createDistrictLayout(ojaOba);
}
