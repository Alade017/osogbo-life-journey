import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  allowedTravelModes,
  CAR_OWNERSHIP_HINT,
  TRAVEL_MODES,
  validateTripRequest,
} from "@/lib/transport-service";
import { neighborhoodTripEstimate } from "@/game/neighborhood-transit";

const base = {
  destinationId: "dest",
  currentLocationId: "here",
  availableModes: [...TRAVEL_MODES],
  balance: 1_000_000,
  fare: 100,
};

describe("car travel needs an owned car", () => {
  it("removes car from the modes without ownership and keeps the rest", () => {
    expect(allowedTravelModes(TRAVEL_MODES, false)).toEqual(["walking", "danfo", "keke", "okada"]);
    expect(allowedTravelModes(TRAVEL_MODES, true)).toEqual([...TRAVEL_MODES]);
  });

  it("blocks a car trip for a player who owns no car", () => {
    expect(validateTripRequest({ ...base, mode: "car" })).toBe(CAR_OWNERSHIP_HINT);
    expect(validateTripRequest({ ...base, mode: "car", ownsCar: false })).toBe(CAR_OWNERSHIP_HINT);
  });

  it("allows a car trip once the player owns a car", () => {
    expect(validateTripRequest({ ...base, mode: "car", ownsCar: true })).toBeNull();
  });

  it("does not block non-car modes", () => {
    expect(validateTripRequest({ ...base, mode: "danfo" })).toBeNull();
    expect(validateTripRequest({ ...base, mode: "walking" })).toBeNull();
  });

  it("neighbourhood quotes exclude car unless the player owns one", () => {
    const destination = {
      id: "dest",
      is_active: true,
      travel_fare: 300,
      travel_minutes: 20,
      metadata: {},
    };
    expect(neighborhoodTripEstimate(destination, "here", "car")).toBeNull();
    expect(neighborhoodTripEstimate(destination, "here", "car", true)).not.toBeNull();
  });

  it("the travel RPC rejects car trips without a character_vehicles row", () => {
    const migration = readFileSync(
      resolve(__dirname, "../../supabase/migrations/20261202042151_car_ownership.sql"),
      "utf8",
    );
    expect(migration).toMatch(
      /p_mode = 'car' and not exists \(select 1 from public\.character_vehicles/,
    );
    expect(migration).toMatch(/raise exception 'You need to own a car to travel by car'/);
  });

  it("purchases are restricted to PrimeRide and cannot be granted by clients", () => {
    const migration = readFileSync(
      resolve(__dirname, "../../supabase/migrations/20261202042151_car_ownership.sql"),
      "utf8",
    );
    expect(migration).toMatch(/Go to PrimeRide to buy a car/);
    expect(migration).toMatch(
      /revoke execute on function public\.buy_dealership_vehicle\(text\) from public, anon;/,
    );
    expect(migration).not.toMatch(/grant insert on public\.character_vehicles/);
  });

  it("car purchases are idempotent per request ID", () => {
    const migration = readFileSync(
      resolve(
        __dirname,
        "../../supabase/migrations/20261206151125_buy_dealership_vehicle_idempotent.sql",
      ),
      "utf8",
    );
    expect(migration).toMatch(/buy_dealership_vehicle\(p_model_id text, p_request_id uuid\)/);
    expect(migration).toMatch(/operation = 'buy_dealership_vehicle'/);
    expect(migration).toMatch(
      /revoke execute on function public\.buy_dealership_vehicle\(text, uuid\) from public, anon;/,
    );
  });
});
