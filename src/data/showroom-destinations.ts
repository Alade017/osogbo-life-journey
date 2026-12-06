import { eleganceTechHub } from "@/game/elegance-tech-hub";

/**
 * Frontend showroom definitions. Existing landmark identifiers remain unchanged.
 * These definitions do not grant travel access or enable transactions.
 * Use these definitions for commercial venue presentation, not authoritative location data.
 */
export const showroomDestinations = {
  "car-dealership": {
    name: "PrimeRide",
    description: "Personal and commercial vehicle showroom",
    departments: ["personal-cars", "suvs-and-pickups", "commercial-vehicles"],
    mode: "replacement",
  },
  "cinema-event-hall": {
    name: "Exotic Motors Gallery",
    description: "Luxury and performance vehicle showroom",
    departments: ["luxury-cars", "supercars"],
    mode: "replacement",
  },
  "post-office-cafe": {
    name: "Electronics World",
    description: "A showroom for home appliances, televisions, computers, audio and gaming.",
    departments: ["appliances", "televisions", "computing", "home-audio", "gaming"],
    mode: "replacement",
  },
  [eleganceTechHub.slug]: {
    name: eleganceTechHub.name,
    description: eleganceTechHub.description,
    departments: ["laptops", "desktops"],
    mode: "additional",
  },
} as const;

export type ShowroomLandmarkId = keyof typeof showroomDestinations;

export function getShowroomDestination(id: string) {
  return Object.prototype.hasOwnProperty.call(showroomDestinations, id)
    ? showroomDestinations[id as ShowroomLandmarkId]
    : undefined;
}
