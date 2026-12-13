/**
 * Reserved GLB slots for NPC-operated vehicles.
 *
 * Upload the authored GLBs later and replace the null entries with their model paths.
 * These are deliberately separate from PrimeRide's player/NPC-owned dealership catalogue.
 */
export const COMMERCIAL_VEHICLE_ASSETS = {
  keke: null,
  korope: null,
  okada: null,
} as const;

export const SERVICE_VEHICLE_ASSETS = {
  truck: null,
  ambulance: null,
} as const;

export type CommercialVehicleId = keyof typeof COMMERCIAL_VEHICLE_ASSETS;
export type ServiceVehicleId = keyof typeof SERVICE_VEHICLE_ASSETS;

export type VehicleOwnershipClass = "owned" | "commercial" | "service";
