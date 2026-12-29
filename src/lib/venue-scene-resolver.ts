import { bukaLocation } from "@/game/buka-compound";
import { eleganceTechHub } from "@/game/elegance-tech-hub";
import { artCraftGallery } from "@/game/art-craft-gallery";
import { uniosunCampus } from "@/game/uniosun-campus";
import { civicHq } from "@/game/oke-baale-hq";
import { ELECTRONICS_WORLD_SLUG } from "@/game/electronics-world";
import { ATAOJA_STATION_LANDMARK } from "@/game/ataoja-station";
import { SALON_TAILOR_SLUG } from "@/game/salon-tailor";
import { BEAUTY_SPA_ID } from "@/game/beauty-spa";
import { HARDWARE_DEPOT_SLUG } from "@/game/hardware-depot";
import { ELECTRONICS_DEPOT_SLUG } from "@/game/electronics-depot";
import { DRINKS_DEPOT_SLUG } from "@/game/drinks-depot";
import { FABRIC_MILL_SLUG } from "@/game/fabric-mill";
import { freedomPark } from "@/game/freedom-park";
import { EAST_TRANSIT_TERMINAL_SLUG } from "@/game/east-transit-terminal";
import { FIRE_RESCUE_HQ_SLUG } from "@/game/fire-rescue-hq";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { RIVERSIDE_FOOD_COURT_SLUG } from "@/game/riverside-food-court";
import { COMMUNITY_EVENT_CENTRE_SLUG } from "@/game/community-event-centre";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";

export type VenueSceneKind =
  | "eleganceTechHub"
  | "bukaCompound"
  | "electronicsWorld"
  | "ataojaStation"
  | "salonTailor"
  | "mall"
  | "beautySpa"
  | "clinic"
  | "specialistHospital"
  | "veterinaryClinic"
  | "hardwareDepot"
  | "electronicsDepot"
  | "drinksDepot"
  | "fabricMill"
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
  | "communityEventCentre"
  | "worship"
  | "artCraftGallery"
  | "uniosunCampus"
  | "campus"
  | "civicHq"
  | "civic"
  | "fireRescueHq"
  | "osunHighCourt"
  | "bank"
  | "freedomPark"
  | "eastTransitTerminal"
  | "transport"
  | "healthcare"
  | "market"
  | "workplace"
  | "retail"
  | "riversideFoodCourt"
  | "food"
  | "environment"
  | "generic";

export function resolveVenueScene(
  slug: string,
  venue: LocationVenueDesign,
  locationId?: string,
): VenueSceneKind {
  if (slug === bukaLocation.id) return "bukaCompound";
  if (slug === eleganceTechHub.slug && locationId) return "eleganceTechHub";
  if (slug === ELECTRONICS_WORLD_SLUG) return "electronicsWorld";
  if (slug === ATAOJA_STATION_LANDMARK) return "ataojaStation";
  if (slug === SALON_TAILOR_SLUG) return "salonTailor";
  if (slug === BEAUTY_SPA_ID) return "beautySpa";
  if (slug === specialistHospital.slug) return "specialistHospital";
  if (slug === veterinaryClinic.slug) return "veterinaryClinic";
  if (slug === COMMUNITY_EVENT_CENTRE_SLUG) return "communityEventCentre";
  if (slug === "youth-arts-centre") return "artsCentre";
  if (slug === "oja-oba" && locationId) return "ojaObaMarket";
  if (slug === HARDWARE_DEPOT_SLUG) return "hardwareDepot";
  if (slug === ELECTRONICS_DEPOT_SLUG) return "electronicsDepot";
  if (slug === DRINKS_DEPOT_SLUG) return "drinksDepot";
  if (slug === FABRIC_MILL_SLUG) return "fabricMill";
  if (slug === "fish-market") return "fishMarket";
  if (slug === "stadium") return "stadium";
  if (slug === "sports-ground") return "sportsGround";
  if (slug === "lantern-club") return "nightclub";
  if (slug === artCraftGallery.slug) return "artCraftGallery";
  if (slug === uniosunCampus.slug) return "uniosunCampus";
  if (slug === civicHq.slug) return "civicHq";
  if (slug === freedomPark.slug || slug === "neighborhood-play-park") return "freedomPark";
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
  if (slug === FIRE_RESCUE_HQ_SLUG) return "fireRescueHq";
  if (slug === osunHighCourt.slug) return "osunHighCourt";
  if (venue.civicService) return "civic";
  if (venue.bankInterior) return "bank";
  if (venue.transportPark) return "transport";
  if (venue.scene === "healthcare") return "healthcare";
  if (venue.scene === "market") return "market";
  if (venue.scene === "workplace") return "workplace";
  if (venue.retailInterior) return "retail";
  if (slug === RIVERSIDE_FOOD_COURT_SLUG) return "riversideFoodCourt";
  if (venue.foodInterior) return "food";
  if (venue.environment) return "environment";
  return "generic";
}
