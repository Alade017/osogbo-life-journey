import { fireEvent, render, screen } from "@testing-library/react";
import { within } from "@testing-library/dom";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CityMapDashboard } from "@/components/game/CityMapDashboard";
import { artCraftGallery } from "@/game/art-craft-gallery";
import townData from "@/data/osogbo-town.json";
import osunPlaces from "@/data/osun-public-places.json";
import { MapCanvas } from "@/components/map/MapCanvas";
import { findMapPlaceAction } from "@/lib/map-place-action.server";
import {
  clearPendingDepartureFromHome,
  peekPendingDepartureFromHome,
  takeDepartureFromHome,
} from "@/lib/home-departure";
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useNavigate: () => testState.navigate,
    useLocation: (options?: { select?: (location: { href: string }) => unknown }) => {
      const location = { href: testState.href };
      return options?.select ? options.select(location) : location;
    },
    Link: ({ to, children, ...props }: { to: string; children: ReactNode; className?: string }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});
const testState = vi.hoisted(() => ({
  href: "/map",
  navigate: vi.fn(),
  travelToLocation: vi.fn(),
  character: null as Record<string, unknown> | null,
  locations: [] as Record<string, unknown>[],
  wallet: null as Record<string, unknown> | null,
  insideHome: false,
  salonOnServer: true,
}));
vi.mock("@/lib/living-cost-service", () => ({
  canonicalHomeOptions: (id: string) => ({
    queryKey: ["canonicalHousingHome", id],
    queryFn: async () =>
      testState.insideHome
        ? {
            playerPropertyId: "player-property",
            propertyId: "property",
            houseTypeId: "bungalow",
            name: "Home",
          }
        : null,
  }),
}));
const eventState = vi.hoisted(() => ({
  events: [] as import("@/lib/city-event-service").CityEventOccurrence[],
}));
vi.mock("@/hooks/use-city-events", () => ({
  useCityEvents: () => ({ data: { events: eventState.events }, isError: false }),
}));

vi.mock("@/lib/map-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/map-api")>()),
  requestAvailableMapLandmarks: vi.fn(async () => [
    ...townData.landmarks
      .map((place) => place.id)
      .filter((id) => testState.salonOnServer || id !== "hair-salon-tailor"),
    "olaiya-junction",
    "oja-oba-market",
  ]),
  requestMapLandmark: vi.fn(async () => ({ landmark: { min_age: 0 } })),
}));
vi.mock("@/lib/game", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/game")>()),
  rpc: {
    ...(await importOriginal<typeof import("@/lib/game")>()).rpc,
    travelToLocation: testState.travelToLocation,
  },
  q: Object.fromEntries(
    [
      "character",
      "jobs",
      "locations",
      "wallet",
      "billboards",
      "advertisements",
      "playerAdvertisements",
    ].map((name) => [
      name,
      () => ({
        queryKey: [name],
        queryFn: async () => {
          if (name === "character") return testState.character;
          if (name === "locations") return testState.locations;
          if (name === "wallet") return testState.wallet;
          return [];
        },
      }),
    ]),
  ),
}));
vi.mock("@/hooks/use-world-clock", () => ({ useWorldClock: () => ({ data: null }) }));

const clients: QueryClient[] = [];

beforeEach(() => {
  testState.href = "/map";
  eventState.events = [];
  testState.navigate.mockReset();
  testState.travelToLocation.mockReset();
  testState.character = null;
  testState.locations = [];
  testState.wallet = null;
  testState.insideHome = false;
  testState.salonOnServer = true;
  const pending = takeDepartureFromHome();
  if (pending) clearPendingDepartureFromHome(pending);
  class TestResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe() {
      this.callback(
        [{ contentRect: { width: 1200, height: 800 } } as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      );
    }
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal("ResizeObserver", TestResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
  clients.splice(0).forEach((client) => client.clear());
});

/** Picks a place from the accessible "Places on the map" list, which opens its travel sheet. */
function openPlace(label: string) {
  fireEvent.click(
    within(screen.getByRole("list", { name: "Places on the map" })).getByRole("button", {
      name: new RegExp(`^${label},`, "i"),
    }),
  );
}

function renderDashboard(
  currentSlug?: string,
  insideHome = false,
  availableLandmarkIds: string[] = [
    ...townData.landmarks.map((place) => place.id),
    "olaiya-junction",
    "oja-oba-market",
  ],
) {
  testState.insideHome = insideHome;
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (currentSlug) {
    testState.character = {
      id: "test-character",
      user_id: "test-account",
      current_location_id: "confirmed-location",
      level: 5,
      inside_home_property_id: insideHome ? "player-property" : null,
    };
    testState.locations = [
      { id: "confirmed-location", slug: currentSlug, name: "Current location" },
      {
        id: "destination-city-centre",
        slug: "city-centre",
        name: "City Centre",
        travel_fare: 100,
        travel_minutes: 10,
        level_required: 1,
        metadata: { available_transport_modes: ["walking", "danfo"] },
      },
      {
        id: "destination-oja-oba",
        slug: "oja-oba",
        name: "Oja-Oba Market",
        travel_fare: 100,
        travel_minutes: 10,
        level_required: 1,
        metadata: { available_transport_modes: ["walking", "danfo"] },
      },
      {
        id: "destination-central-mosque",
        slug: "osogbo-central-mosque",
        name: "Osogbo Central Mosque",
        travel_fare: 100,
        travel_minutes: 8,
        level_required: 1,
        metadata: { available_transport_modes: ["walking", "danfo"] },
      },
      ...(currentSlug === "government-area"
        ? []
        : [
            {
              id: "destination-government-area",
              slug: "government-area",
              name: "Civic Services District",
              travel_fare: 100,
              travel_minutes: 8,
              level_required: 1,
              metadata: { available_transport_modes: ["walking", "danfo"] },
            },
          ]),
      {
        id: "destination-cedar-bank",
        slug: "cedar-bank",
        name: "Cedar Bank",
        travel_fare: 100,
        travel_minutes: 10,
        level_required: 1,
        metadata: { available_transport_modes: ["walking", "danfo"] },
      },
    ];
    testState.wallet = { balance: 10000 };
    queryClient.setQueryDefaults(["character"], { staleTime: Infinity });
    queryClient.setQueryDefaults(["locations"], { staleTime: Infinity });
    queryClient.setQueryData(["character"], testState.character);
    queryClient.setQueryData(["locations"], testState.locations);
    queryClient.setQueryData(["wallet"], testState.wallet);
  }
  clients.push(queryClient);
  queryClient.setQueryData(
    ["mapAvailableLandmarks"],
    availableLandmarkIds.filter((id) => testState.salonOnServer || id !== "hair-salon-tailor"),
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <CityMapDashboard />
    </QueryClientProvider>,
  );
}

describe("isometric town map", () => {
  it("prepares a career commute without starting travel", async () => {
    testState.href = "/map?workplace=cedar-bank";
    renderDashboard("residential");
    expect(await screen.findByRole("dialog")).toBeVisible();
    await screen.findByText("Destination access confirmed.");
    expect(testState.travelToLocation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("does not select an unknown workplace or start travel", async () => {
    testState.href = "/map?workplace=unknown-workplace";
    renderDashboard("residential");
    expect(await screen.findByText(/no uniquely available map marker/i)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("opens the walking route from the town map", () => {
    renderDashboard("oja-oba");
    fireEvent.click(screen.getByRole("button", { name: "Current neighbourhood" }));
    expect(testState.navigate).toHaveBeenCalledWith({ to: "/neighborhood" });
  });

  it("offers the transport selector rather than walking when another district is confirmed", async () => {
    renderDashboard("uniosun-main-campus");
    openPlace("Oja-Oba Market");
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  }, 15_000);

  it("routes the Olaiya salon pin through the existing City Centre destination", async () => {
    renderDashboard("oja-oba");
    const pin = await within(screen.getByRole("list", { name: "Places on the map" })).findByRole(
      "button",
      { name: /^Beauty Salon & Spa,/i },
    );
    fireEvent.click(pin);
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(testState.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Enter /i }));
    expect(testState.navigate).toHaveBeenCalledWith({
      to: "/location/$slug",
      params: { slug: "city-centre" },
      search: { landmark: "olaiya-barber" },
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("opens Mama Sikira Buka through the existing City Centre arrival route", async () => {
    renderDashboard("oja-oba", false, []);
    const pin = await within(screen.getByRole("list", { name: "Places on the map" })).findByRole(
      "button",
      { name: /^Mama Sikira Buka Kitchen,/i },
    );
    fireEvent.click(pin);
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(testState.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Enter /i }));
    expect(testState.navigate).toHaveBeenCalledWith({
      to: "/location/$slug",
      params: { slug: "city-centre" },
      search: { landmark: "olaiya-buka" },
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("matches a selected venue with its server event landmark ID", async () => {
    eventState.events = [
      {
        occurrenceId: "arts-week",
        id: "arts-day",
        title: "Youth Arts Open Day",
        description: "Meet neighbours.",
        locationSlug: "youth-arts-centre",
        locationName: "Youth Arts Centre",
        landmarkId: "youth-arts-centre",
        districtId: "east-gate",
        startsAt: "2026-10-28T08:00:00Z",
        endsAt: "2026-10-28T15:00:00Z",
        status: "active",
        joined: false,
      },
    ];
    renderDashboard();
    fireEvent.click(
      within(screen.getByRole("list", { name: "Places on the map" })).getByRole("button", {
        name: /Youth Arts Centre,/i,
      }),
    );
    fireEvent.click(await screen.findByRole("tab", { name: "Details & activities" }));
    expect(await screen.findByText(/Youth Arts Open Day · Until/)).toBeVisible();
  });

  it("opens the salon's Oja-Oba arrival route when the venue has no dedicated map record", async () => {
    testState.salonOnServer = false;
    renderDashboard("residential");
    await screen.findByRole("button", { name: /^Hair Salon and Tailor,/i });
    openPlace("Hair Salon and Tailor");
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(testState.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Enter /i }));
    expect(testState.navigate).toHaveBeenCalledWith({
      to: "/location/$slug",
      params: { slug: "oja-oba" },
      search: { landmark: "hair-salon-tailor" },
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("opens the transport selector on landmark selection and cancellation does not travel", async () => {
    renderDashboard("residential");
    openPlace("Cedar Bank");
    expect(await screen.findByRole("dialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(testState.travelToLocation).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  }, 15_000);

  it("sends one RPC with the selected mode and navigates only after saved location refresh", async () => {
    renderDashboard("residential");
    testState.travelToLocation.mockImplementation(
      async ({ locationId }: { locationId: string; mode: string }) => {
        testState.character = {
          ...testState.character,
          current_location_id: locationId,
        };
        return { location: "cedar-bank" };
      },
    );
    openPlace("Cedar Bank");
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    const confirmButton = screen.getByRole("button", { name: "Confirm and travel" });
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await vi.waitFor(() => {
      expect(testState.travelToLocation).toHaveBeenCalledTimes(1);
      expect(testState.navigate).toHaveBeenCalledWith({
        to: "/location/$slug",
        params: { slug: "cedar-bank" },
      });
    });
    expect(testState.travelToLocation).toHaveBeenCalledWith({
      locationId: "destination-cedar-bank",
      mode: "danfo",
    });
  }, 15_000);

  it("keeps Ataoja's landmark selected after the shared district trip is confirmed", async () => {
    renderDashboard("residential");
    testState.travelToLocation.mockImplementation(
      async ({ locationId }: { locationId: string }) => {
        testState.character = { ...testState.character, current_location_id: locationId };
      },
    );
    openPlace("Ataoja Police Station");
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm and travel" }));
    await vi.waitFor(() =>
      expect(testState.navigate).toHaveBeenCalledWith({
        to: "/location/$slug",
        params: { slug: "government-area" },
        search: { landmark: "ataoja-police-station" },
      }),
    );
    expect(testState.travelToLocation).toHaveBeenCalledTimes(1);
  });

  it("allows entering Ataoja without paying again when already at the district", async () => {
    renderDashboard("government-area");
    openPlace("Ataoja Police Station");
    fireEvent.click(await screen.findByRole("button", { name: "Enter station" }));
    expect(testState.navigate).toHaveBeenCalledWith({
      to: "/location/$slug",
      params: { slug: "government-area" },
      search: { landmark: "ataoja-police-station" },
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it.each([
    ["Oja-Oba Mosque", "destination-central-mosque", "osogbo-central-mosque"],
    ["Oja-Oba Market", "destination-oja-oba", "oja-oba"],
  ])("travels from the %s pin to its own location", async (label, destinationId, slug) => {
    renderDashboard("residential");
    expect(townData.landmarks.find((place) => place.label === label)?.locationSlug).toBe(slug);
    testState.travelToLocation.mockImplementation(
      async ({ locationId }: { locationId: string }) => {
        testState.character = { ...testState.character, current_location_id: locationId };
      },
    );
    openPlace(label);
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm and travel" }));

    await vi.waitFor(() =>
      expect(testState.navigate).toHaveBeenCalledWith({
        to: "/location/$slug",
        params: { slug },
      }),
    );
    expect(testState.travelToLocation).toHaveBeenCalledExactlyOnceWith({
      locationId: destinationId,
      mode: "danfo",
    });
  });

  it("keeps the player on the map after failed travel", async () => {
    renderDashboard("residential");
    testState.travelToLocation.mockRejectedValueOnce(new Error("INSUFFICIENT_FUNDS"));
    openPlace("Cedar Bank");
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm and travel" }));

    await vi.waitFor(() => expect(testState.travelToLocation).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have enough money");
    expect(testState.navigate).not.toHaveBeenCalled();
    expect(testState.character?.["current_location_id"]).toBe("confirmed-location");
  }, 15_000);

  it("clears the queued home departure when navigation to the house fails", async () => {
    renderDashboard("residential", true);
    testState.navigate.mockRejectedValueOnce(new Error("navigation failed"));
    openPlace("Cedar Bank");
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm and travel" }));

    await vi.waitFor(() => expect(testState.navigate).toHaveBeenCalledWith({ to: "/house" }));
    await vi.waitFor(() => expect(peekPendingDepartureFromHome()).toBeNull());
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  }, 15_000);

  it("preserves the queued home departure after successful navigation", async () => {
    renderDashboard("residential", true);
    testState.navigate.mockResolvedValueOnce(undefined);
    openPlace("Cedar Bank");
    await screen.findByText("Destination access confirmed.");
    fireEvent.click(screen.getByRole("radio", { name: /Danfo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm and travel" }));

    await vi.waitFor(() => expect(testState.navigate).toHaveBeenCalledWith({ to: "/house" }));
    expect(takeDepartureFromHome()).toEqual({
      locationId: "destination-cedar-bank",
      mode: "danfo",
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  }, 15_000);

  it("offers the playable neighborhood for an active destination with a valid row", async () => {
    renderDashboard("residential");
    fireEvent.click(
      within(screen.getByRole("list", { name: "Places on the map" })).getByRole("button", {
        name: /Cedar Bank,/i,
      }),
    );
    await screen.findByRole("button", { name: "Confirm and travel" });
    expect(screen.queryByText(/does not have a playable neighborhood/i)).not.toBeInTheDocument();
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  }, 15_000);
  it("renders the 3D town region and a keyboard-accessible list", () => {
    renderDashboard();
    expect(screen.getByRole("region", { name: /Interactive 3D town map/i })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Places on the map" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Places on the map" })).getByRole("button", {
        name: /Osun High Court, services/i,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Illustrated town map fallback" })).toBeNull();
  });

  it("opens the local gallery when the travel catalogue has no matching venue", async () => {
    renderDashboard(undefined, false, []);
    await screen.findByRole("button", { name: /^Art and Craft Gallery,/i });
    openPlace(artCraftGallery.name);
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(testState.navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Enter /i }));
    expect(testState.navigate).toHaveBeenCalledWith({
      to: "/location/$slug",
      params: { slug: artCraftGallery.slug },
    });
    expect(testState.travelToLocation).not.toHaveBeenCalled();
  });

  it("keeps district and housing listings out of map selection", async () => {
    renderDashboard();
    expect(screen.queryByRole("list", { name: "Districts on the map" })).toBeNull();
    expect(screen.queryByRole("button", { name: /open .*vacant|view property/i })).toBeNull();
    fireEvent.click(screen.getByRole("region", { name: /interactive 3D town map/i }));
    expect(screen.queryByRole("dialog")).toBeNull();

    openPlace("East Transit Terminal");
    expect(await screen.findByRole("dialog", { name: "East Transit Terminal" })).toBeVisible();
    expect(screen.queryByText("Workplaces")).toBeNull();
    expect(screen.queryByText("Places and landmarks")).toBeNull();
  });

  it("defines a hand-authored grid and fictional public venues with action definitions", () => {
    expect(townData.meta.grid).toEqual({ columns: 40, rows: 24, cellSize: 2 });
    expect(townData.grid.rows).toHaveLength(24);
    expect(townData.grid.rows.every((row) => row.length === 40)).toBe(true);
    expect(townData.districts.map(({ name }) => name)).toEqual([
      "Olaiya Junction",
      "Oja-Oba",
      "Isale-Aro",
      "Ogo-Oluwa",
      "Oke-Fia",
      "Old Garage",
      "Abere & Ring Road",
      "Ota-Efun & Testing Ground",
      "Riverside (Osun Grove Axis)",
      "Oke-Baale",
    ]);
    expect(townData.landmarks.map((place) => place.label)).toEqual(
      expect.arrayContaining([
        "Osun High Court",
        "Fire and Rescue Station",
        "Cedar Bank",
        "Meridian Bank",
        "Lantern Club",
      ]),
    );
    // Some landmarks, such as junctions and public services, have no activity; those that do
    // must have unique, server-defined actions.
    for (const place of townData.landmarks) {
      expect(new Set(place.actions.map((action) => action.id)).size).toBe(place.actions.length);
      for (const action of place.actions) {
        expect(findMapPlaceAction(place.id, action.id)).not.toBeNull();
      }
    }
    expect(
      townData.landmarks.filter((place) => place.category === "worship").map((place) => place.id),
    ).toEqual(["osogbo-central-mosque"]);
    expect(JSON.stringify(townData)).not.toMatch(/\/models\/city\//);
    expect(JSON.stringify(townData.landmarks).toLowerCase()).not.toMatch(
      /sacred|grove|osun-osogbo/,
    );
    expect(townData.landmarks.find((place) => place.id === "lantern-club")?.min_age).toBe(18);
  });

  it("offers only landmarks as targets in the accessible places list", () => {
    const onSelectLandmark = vi.fn();
    render(
      <MapCanvas
        onSelectLandmark={onSelectLandmark}
        billboardMarkers={[
          {
            districtId: "olaiya",
            advertiserName: "Cedar Goods",
          },
        ]}
      />,
    );
    fireEvent.click(
      within(screen.getByRole("list", { name: "Places on the map" })).getByRole("button", {
        name: /Osun High Court, services/i,
      }),
    );
    expect(onSelectLandmark).toHaveBeenCalledWith("civic-court");
    expect(screen.queryByRole("button", { name: "Billboard for Cedar Goods" })).toBeNull();
  });

  it("shows only public venue categories for towns outside the detailed Osogbo map", () => {
    renderDashboard();
    fireEvent.click(screen.getByRole("button", { name: "Explore Osun" }));
    fireEvent.click(screen.getByRole("button", { name: "Ilesa" }));
    expect(screen.getByRole("heading", { name: "Ilesa" })).toBeInTheDocument();
    expect(screen.getByText("Town supermarket")).toBeInTheDocument();
    expect(screen.getByText("Community club")).toBeInTheDocument();
    const allowed = new Set(["supermarket", "club", "court", "phone_store"]);
    expect(
      osunPlaces.towns
        .filter((town) => !town.detailed)
        .every((town) => town.publicPlaces.every((place) => allowed.has(place.category))),
    ).toBe(true);
  });

  it("keeps each venue action server-defined and gates the club on the server landmark record", () => {
    expect(findMapPlaceAction("civic-court", "court-ask-clerk")?.action.requirement).toBe(
      "Travel here first",
    );
    expect(findMapPlaceAction("cedar-bank", "cedar-budgeting")).not.toBeNull();
    expect(findMapPlaceAction("lantern-club", "club-social")).not.toBeNull();
    expect(findMapPlaceAction("lantern-club", "made-up-action")).toBeNull();
  });
});

it("keeps the transport handoff and cancelling usable from the town map", async () => {
  testState.href = "/map?transport=danfo";
  renderDashboard("city-centre");
  openPlace("Cedar Bank");
  expect(await screen.findByRole("dialog")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cancel travel selection" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(testState.travelToLocation).not.toHaveBeenCalled();
});
