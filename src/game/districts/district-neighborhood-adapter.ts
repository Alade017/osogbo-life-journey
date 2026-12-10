import type { NeighborhoodArea, NeighborhoodObstacle } from "../neighborhood-model.ts";
import { roadFrame, type DistrictLayout } from "./district-layout.ts";

const AREA_SCALE = 4;
const AREA_CENTER = { x: 800, y: 800 } as const;

function toAreaPoint(x: number, z: number) {
  return {
    x: AREA_CENTER.x + x * AREA_SCALE,
    y: AREA_CENTER.y + z * AREA_SCALE,
  };
}

/**
 * Adapts the authored district blueprint into the shared neighbourhood model used by
 * the live renderer, player collision and NPC navigation. The overview footprints are
 * scaled only for this outdoor representation; venue scenes retain their own dimensions.
 */
export function districtLayoutToNeighborhoodArea(layout: DistrictLayout): NeighborhoodArea {
  const places: NeighborhoodObstacle[] = layout.places.map((place) => ({
    id: place.id,
    kind: place.kind,
    label: place.label,
    ...toAreaPoint(place.x, place.z),
    width: place.w * AREA_SCALE,
    height: place.d * AREA_SCALE,
  }));

  const lots: NeighborhoodObstacle[] = layout.lots.map((lot, index) => ({
    id: `district-lot-${index}`,
    kind: lot.archetype === "corner-block" ? "shop" : "compound",
    ...toAreaPoint(lot.x, lot.z),
    width: lot.w * AREA_SCALE,
    height: lot.d * AREA_SCALE,
  }));

  const trees: NeighborhoodObstacle[] = layout.trees.map((tree, index) => ({
    id: `district-tree-${index}`,
    kind: "tree",
    ...toAreaPoint(tree.x, tree.z),
    width: 18,
    height: 18,
  }));

  const kioskRows: NeighborhoodObstacle[] = layout.yards
    .filter((yard) => yard.kind === "kiosk-row")
    .map((yard, index) => ({
      id: `district-kiosk-row-${index}`,
      kind: "kiosk",
      ...toAreaPoint(yard.x, yard.z),
      width: yard.w * AREA_SCALE,
      height: yard.d * AREA_SCALE,
    }));

  const marketAccess = layout.places.find((place) => place.id === "olaiya-market-stalls")?.access;
  const workAccess = layout.places.find((place) => place.id === "meridian-bank")?.access;
  const homeDoor = layout.doors.find((door) => door.id === "olaiya-home-door");

  const objects = [
    {
      id: "home",
      name: "Olaiya homes",
      kind: "home" as const,
      walkIn: true,
      ...toAreaPoint(homeDoor?.x ?? -125, homeDoor?.z ?? 178),
    },
    {
      id: "market",
      name: "Olaiya market access",
      kind: "market" as const,
      walkIn: true,
      shopSlug: null,
      ...toAreaPoint(marketAccess?.x ?? -85, marketAccess?.z ?? 60),
    },
    {
      id: "work",
      name: "Olaiya work access",
      kind: "work" as const,
      walkIn: true,
      ...toAreaPoint(workAccess?.x ?? -145, workAccess?.z ?? 118),
    },
    {
      id: "npc",
      name: "Olaiya neighbour 1",
      kind: "npc" as const,
      walkIn: true,
      ...toAreaPoint(0, 136),
    },
    {
      id: "npc-2",
      name: "Olaiya neighbour 2",
      kind: "npc" as const,
      walkIn: true,
      ...toAreaPoint(110, -134),
    },
    {
      id: "npc-3",
      name: "Olaiya neighbour 3",
      kind: "npc" as const,
      walkIn: true,
      ...toAreaPoint(-20, 60),
    },
  ];

  return {
    slug: "city-centre",
    name: layout.name,
    objects,
    obstacles: [...places, ...lots, ...trees, ...kioskRows],
    angledRoads: layout.roads.map((road) => {
      const frame = roadFrame(road);
      return {
        id: road.id,
        center: toAreaPoint(frame.center.x, frame.center.z),
        width: road.widthM * AREA_SCALE,
        length: layout.sizeM * AREA_SCALE,
        angleRad: road.angleRad ?? 0,
        axis: road.axis,
        type: road.kind === "arterial" ? "arterial" as const : "street" as const,
      };
    }),
    paths: [],
    dressing: [],
    marketStalls: layout.yards
      .filter((yard) => yard.kind === "market")
      .map((yard) => toAreaPoint(yard.x, yard.z)),
    style: {
      ground: 0xd9c9ad,
      grid: 0xcbbd9f,
      road: 0x777872,
      paving: 0xc5b9a5,
      marking: 0xeee6d5,
      verticalRoad: { x: AREA_CENTER.x, width: 0 },
      horizontalRoad: { y: AREA_CENTER.y, height: 0 },
    },
  };
}
