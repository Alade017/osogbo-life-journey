import { artCraftGallery } from "@/game/art-craft-gallery";
import { uniosunCampus } from "@/game/uniosun-campus";
import { civicHq } from "@/game/oke-baale-hq";
import { pulsePlayPark } from "@/game/pulse-play-park";
import { EAST_TRANSIT_TERMINAL_SLUG } from "@/game/east-transit-terminal";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";

export type VenueSceneKind =
  | "mall"
  | "clinic"
  | "specialistHospital"
  | "veterinaryClinic"
  | "fishMarket"
  | "ojaObaMarket"
  | "sportsGround"
  | "stadium"
  | "nightclub"
  | "fuelStation"
  | "dealership"
  | "hotel"
  | "cinema"
  | "postOffice"
  | "pharmacy"
  | "library"
  | "artsCentre"
  | "worship"
  | "artCraftGallery"
  | "uniosunCampus"
  | "campus"
  | "civicHq"
  | "civic"
  | "bank"
  | "pulsePlayPark"
  | "eastTransitTerminal"
  | "transport"
  | "healthcare"
  | "market"
  | "workplace"
  | "retail"
  | "food"
  | "environment"
  | "generic";

export function resolveVenueScene(
  slug: string,
  venue: LocationVenueDesign,
  locationId?: string,
): VenueSceneKind {
  if (slug === specialistHospital.slug) return "specialistHospital";
  if (slug === veterinaryClinic.slug) return "veterinaryClinic";
  if (slug === "youth-arts-centre") return "artsCentre";
  if (slug === "oja-oba" && locationId) return "ojaObaMarket";
  if (slug === "fish-market") return "fishMarket";
  if (slug === "stadium") return "stadium";
  if (slug === "sports-ground") return "sportsGround";
  if (slug === "lantern-club") return "nightclub";
  if (slug === artCraftGallery.slug) return "artCraftGallery";
  if (slug === uniosunCampus.slug) return "uniosunCampus";
  if (slug === civicHq.slug) return "civicHq";
  if (slug === pulsePlayPark.slug) return "pulsePlayPark";
  if (slug === EAST_TRANSIT_TERMINAL_SLUG) return "eastTransitTerminal";
  if (slug === "fuel-and-go") return "fuelStation";
  if (slug === "car-dealership") return "dealership";
  if (slug === "lagoon-hotel") return "hotel";
  if (slug === "cinema-star") return "cinema";
  if (slug === "post-office") return "postOffice";
  if (slug === "old-town-library") return "library";
  if (slug === "community-pharmacy") return "pharmacy";
  if (slug === "osun-mall" && locationId) return "mall";
  if (venue.scene === "clinic") return "clinic";
  if (venue.scene === "worship") return "worship";
  if (venue.scene === "campus") return "campus";
  if (venue.civicService) return "civic";
  if (venue.bankInterior) return "bank";
  if (venue.transportPark) return "transport";
  if (venue.scene === "healthcare") return "healthcare";
  if (venue.scene === "market") return "market";
  if (venue.scene === "workplace") return "workplace";
  if (venue.retailInterior) return "retail";
  if (venue.foodInterior) return "food";
  if (venue.environment) return "environment";
  return "generic";
}
