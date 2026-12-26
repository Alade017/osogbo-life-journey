import { describe, expect, it } from "vitest";
import { mapArrivalSearch } from "@/components/map/map-location-links";
import { ATAOJA_STATION_DISTRICT, ATAOJA_STATION_LANDMARK } from "@/game/ataoja-station";
import { BEAUTY_SPA_DISTRICT, BEAUTY_SPA_ID } from "@/game/beauty-spa";
import { bukaLocation } from "@/game/buka-compound";

describe("mapArrivalSearch", () => {
  it("opens the buka venue when arriving for Mama Sikira", () => {
    expect(mapArrivalSearch(bukaLocation.district, bukaLocation.id)).toEqual({
      landmark: bukaLocation.id,
    });
  });

  it("opens the beauty spa when arriving for the spa", () => {
    expect(mapArrivalSearch(BEAUTY_SPA_DISTRICT, BEAUTY_SPA_ID)).toEqual({
      landmark: BEAUTY_SPA_ID,
    });
  });

  it("keeps the Ataoja station arrival", () => {
    expect(mapArrivalSearch(ATAOJA_STATION_DISTRICT, ATAOJA_STATION_LANDMARK)).toEqual({
      landmark: ATAOJA_STATION_LANDMARK,
    });
  });

  it("opens Olaiya Central's own venue instead of the Olaiya Junction default", () => {
    expect(mapArrivalSearch(BEAUTY_SPA_DISTRICT, "olaiya-central")).toEqual({
      landmark: "olaiya-central",
    });
    expect(mapArrivalSearch(BEAUTY_SPA_DISTRICT, "olaiya-junction")).toBeUndefined();
  });

  it("does not attach a venue to plain district arrivals", () => {
    expect(mapArrivalSearch(bukaLocation.district, "olaiya-junction")).toBeUndefined();
    expect(mapArrivalSearch(bukaLocation.district, null)).toBeUndefined();
  });
});
