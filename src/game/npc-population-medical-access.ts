import town from "@/data/osogbo-town.json";
import { CLINIC_SPAWN, CLINIC_ROOM_APPROACH, clinicPath } from "./clinic-navigation";
import { hospital, hospitalRooms, hospitalRoute } from "./specialist-hospital";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import type { PopulationDestination } from "./npc-population-movement";
import type { WalkPoint } from "./grid-walk-path";

export type MedicalFacility = Readonly<{
  id: string;
  scene: PopulationDestination;
  kind: "clinic" | "hospital";
  entry: WalkPoint;
  reception: WalkPoint;
  waiting: WalkPoint;
  treatment: WalkPoint;
  route: (from: WalkPoint, to: WalkPoint) => readonly WalkPoint[] | null;
}>;
/** Interior access only; hospital exterior, door crossing and street travel
 * require their own mounted adapters. Map-only hospitals are not executable.
 */
export function populationMedicalFacilities(
  isActive: (slug: string) => boolean,
): readonly MedicalFacility[] {
  const rooms = hospitalRooms[0];
  const reception = rooms.find((r) => r.id === "reception"),
    waiting = rooms.find((r) => r.id === "waiting"),
    treatment = rooms.find((r) => r.id === "treatment");
  return town.landmarks.flatMap((landmark): MedicalFacility[] => {
    const slug = landmark.locationSlug;
    if (!slug || !landmark.grid || landmark.category !== "health" || !isActive(slug)) return [];
    const scene: PopulationDestination = {
      kind: "venue",
      districtId: landmark.districtId,
      locationSlug: slug,
      landmarkId: landmark.id,
    };
    if (slug === "community-clinic") {
      const r = CLINIC_ROOM_APPROACH["reception"],
        w = CLINIC_ROOM_APPROACH["waiting"],
        t = CLINIC_ROOM_APPROACH["exam"];
      return r && w && t
        ? [
            {
              id: landmark.id,
              scene,
              kind: "clinic",
              entry: CLINIC_SPAWN,
              reception: r,
              waiting: w,
              treatment: t,
              route: clinicPath,
            },
          ]
        : [];
    }
    if (slug === specialistHospital.slug && reception && waiting && treatment)
      return [
        {
          id: landmark.id,
          scene,
          kind: "hospital",
          entry: hospital.lobby,
          reception: reception.point,
          waiting: waiting.point,
          treatment: treatment.point,
          route: (from, to) => hospitalRoute(0, from, to),
        },
      ];
    return [];
  });
}
export function medicalFacilityRoutes(facility: MedicalFacility) {
  const points = [
    facility.entry,
    facility.reception,
    facility.waiting,
    facility.treatment,
    facility.entry,
  ];
  const routes: (readonly WalkPoint[])[] = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!,
      to = points[i]!,
      route = facility.route(from, to),
      end = route?.at(-1);
    if (
      !route?.length ||
      !end ||
      !route.every((p) => p.every(Number.isFinite)) ||
      Math.hypot(end[0] - to[0], end[1] - to[1]) > 0.15
    )
      return null;
    routes.push(route);
  }
  return routes;
}
