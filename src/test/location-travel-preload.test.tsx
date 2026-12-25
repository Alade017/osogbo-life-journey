import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HARDWARE_DEPOT_LOCATION, HARDWARE_DEPOT_SLUG } from "@/game/hardware-depot";
import { Route } from "@/routes/_authenticated/_game/location.$slug";
import { peekPendingDepartureFromHome, takeDepartureFromHome } from "@/lib/home-departure";

const state = vi.hoisted(() => ({
  slug: "osun-mall",
  landmark: undefined as string | undefined,
  currentLocationId: "origin",
  type: "commercial",
  balance: 1000,
  preload: vi.fn(),
  networkAllowed: vi.fn(),
  homeCheck: vi.fn(),
  travel: vi.fn(),
  navigate: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: React.ComponentType }) => ({
    options,
    useParams: () => ({ slug: state.slug }),
    useSearch: () => ({ landmark: state.landmark }),
  }),
  useNavigate: () => state.navigate,
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { href: "/location/test", pathname: "/location/test", search: {} } }),
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: state.error } }));
vi.mock("@/components/game/venue-preloader", () => ({ preloadVenueModule: state.preload }));
vi.mock("@/lib/venue-preload-policy", () => ({ canPreloadVenueInBrowser: state.networkAllowed }));
vi.mock("@/lib/home-departure-query", () => ({ hasConfirmedHomeDeparture: state.homeCheck }));
vi.mock("@/hooks/use-world-clock", () => ({ useWorldClock: () => ({ data: undefined }) }));
vi.mock("@/lib/seo", () => ({ pageMeta: vi.fn() }));
vi.mock("@/components/game/LocationVenueScene", () => ({
  LocationVenueScene: ({ slug }: { slug: string }) => <div data-testid="venue-scene">{slug}</div>,
}));
vi.mock("@/components/game/LocationActivities", () => ({ LocationActivities: () => null }));
vi.mock("@/components/game/CityEventParticipation", () => ({ CityEventParticipation: () => null }));
vi.mock("@/components/game/PartyVenuePanel", () => ({ PartyVenuePanel: () => null }));
vi.mock("@/components/game/ui", () => ({ EmptyState: () => null, LoadingState: () => null }));
vi.mock("@/lib/game", () => {
  const query = (key: string) => () => ({ queryKey: [key], queryFn: async () => [] });
  return {
    formatNaira: (value: number) => `₦${value}`,
    formatNairaShort: (value: number) => `₦${value}`,
    // Any query key resolves to an empty query, so the mock does not drift from the routes.
    q: new Proxy({} as Record<string, unknown>, {
      get: (_target, key) => query(String(key)),
    }),
    rpc: {
      travelToLocation: state.travel,
      selectJob: vi.fn(),
      eatAtPlace: vi.fn(),
    },
    useGameAction: (mutate: unknown) => ({ mutate, isPending: false }),
  };
});

// Keep the route callbacks and state transitions; replace only the visual panel.
vi.mock("@/components/game/TravelPanel", () => ({
  TravelPanel: ({
    onStart,
    state: travelState,
  }: {
    onStart: () => void;
    state: { status: string };
  }) => (
    <div>
      <span>{travelState.status}</span>
      <button onClick={onStart}>Confirm travel</button>
    </div>
  ),
}));

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  state.slug = "osun-mall";
  state.landmark = undefined;
  state.currentLocationId = "origin";
  state.type = "commercial";
  state.balance = 1000;
  state.preload.mockReset().mockResolvedValue(true);
  state.networkAllowed.mockReset().mockReturnValue(true);
  state.homeCheck.mockReset().mockResolvedValue(false);
  state.navigate.mockReset().mockResolvedValue(undefined);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  takeDepartureFromHome();
});
afterEach(() => {
  cleanup();
  client.clear();
  takeDepartureFromHome();
  vi.useRealTimers();
});

function show(savedSlug = state.slug) {
  client.setQueryData(
    ["locations"],
    [
      {
        id: "destination",
        slug: savedSlug,
        name: "Test destination",
        type: state.type,
        level_required: 1,
        travel_fare: 200,
        travel_minutes: 10,
        metadata: { available_transport_modes: ["danfo"] },
      },
    ],
  );
  client.setQueryData(["character"], {
    id: "player",
    current_location_id: state.currentLocationId,
    level: 5,
  });
  client.setQueryData(["wallet"], { balance: state.balance });
  for (const key of ["places", "jobs", "myJobs", "courses", "myCourses", "playerSkills"]) {
    client.setQueryData([key], []);
  }
  const Page = Route.options.component!;
  return render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
}
function selectDestination() {
  fireEvent.click(screen.getByRole("button", { name: "Choose destination" }));
}
async function confirmTravel() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm travel" }));
  });
}
async function finishTravelTimer() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
}

it("blocks an old link even when the retired destination remains in the local cache", () => {
  state.slug = "central-mosque";
  show();
  expect(screen.queryByRole("button", { name: "Choose destination" })).toBeNull();
  expect(screen.queryByText("Venue interior")).toBeNull();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).not.toHaveBeenCalled();
});

it("opens Beauty Salon & Spa only after arrival at the backing Olaiya location", () => {
  state.slug = "city-centre";
  state.landmark = "olaiya-barber";
  state.currentLocationId = "destination";
  show();
  expect(screen.getByTestId("venue-scene")).toHaveTextContent("olaiya-barber");
  expect(state.navigate).not.toHaveBeenCalled();
});

it("retains the spa destination when departure starts inside the home", async () => {
  state.slug = "city-centre";
  state.landmark = "olaiya-barber";
  state.homeCheck.mockResolvedValue(true);
  show();
  selectDestination();
  await confirmTravel();
  expect(state.navigate).toHaveBeenCalledWith({ to: "/house" });
  expect(peekPendingDepartureFromHome()).toEqual({
    locationId: "destination",
    mode: "danfo",
    landmark: "olaiya-barber",
  });
});

it("does not preload while browsing a destination", () => {
  show();
  selectDestination();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).not.toHaveBeenCalled();
});
it("preloads the selected venue with its location ID", async () => {
  show();
  selectDestination();
  await confirmTravel();
  expect(state.preload).toHaveBeenCalledTimes(1);
  expect(state.preload).toHaveBeenCalledWith("osun-mall", expect.any(Object), "destination");
  expect(state.travel).not.toHaveBeenCalled();
  await finishTravelTimer();
  expect(state.travel).toHaveBeenCalledTimes(1);
  expect(state.travel).toHaveBeenCalledWith({ locationId: "destination", mode: "danfo" });
});
it("does not preload when the player cannot afford travel", async () => {
  state.balance = 0;
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).not.toHaveBeenCalled();
  expect(state.error).toHaveBeenCalled();
});
it("preserves travel when network policy blocks preloading", async () => {
  state.networkAllowed.mockReturnValue(false);
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).toHaveBeenCalledTimes(1);
});
it("skips bank destinations using their separate route", async () => {
  state.slug = "cedar-bank";
  state.type = "bank";
  show();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).toHaveBeenCalledTimes(1);
});
it("preserves the home departure handoff", async () => {
  state.homeCheck.mockResolvedValue(true);
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.navigate).toHaveBeenCalledWith({ to: "/house" });
  expect(peekPendingDepartureFromHome()).toEqual({ locationId: "destination", mode: "danfo" });
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).not.toHaveBeenCalled();
});
it("skips preload if home status verification fails", async () => {
  state.homeCheck.mockRejectedValue(new Error("Home status unavailable"));
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).not.toHaveBeenCalled();
  expect(state.travel).not.toHaveBeenCalled();
  expect(state.error).toHaveBeenCalled();
});
it("does not wait for preloading before submitting travel", async () => {
  state.preload.mockImplementation(() => new Promise<boolean>(() => {}));
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).toHaveBeenCalledTimes(1);
  expect(state.travel).toHaveBeenCalledTimes(1);
});
it("preserves travel when venue preloading fails", async () => {
  state.preload.mockResolvedValue(false);
  show();
  selectDestination();
  await confirmTravel();
  await finishTravelTimer();
  expect(state.preload).toHaveBeenCalledTimes(1);
  expect(state.travel).toHaveBeenCalledTimes(1);
});

it("opens the clinic as the destination world only after the saved arrival is confirmed", async () => {
  state.slug = "community-clinic";
  show();
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  await act(async () => {
    client.setQueryData(["character"], {
      id: "player",
      current_location_id: "destination",
      level: 5,
    });
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(screen.getByTestId("venue-scene").closest(".destination-scene")).not.toBeNull();
  expect(screen.queryByText(/^Walk /)).not.toBeInTheDocument();
  expect(screen.queryByText("arrived")).not.toBeInTheDocument();
});
it("opens confirmed district streets without asking the player to walk there again", async () => {
  state.slug = "city-centre";
  show();
  expect(state.navigate).not.toHaveBeenCalled();
  await act(async () => {
    client.setQueryData(["character"], {
      id: "player",
      current_location_id: "destination",
      level: 5,
    });
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(state.navigate).toHaveBeenCalledWith({ to: "/neighborhood", replace: true });
  expect(state.travel).not.toHaveBeenCalled();
});

it("opens Ataoja only after arrival at the shared district with the station selected", () => {
  state.slug = "government-area";
  state.landmark = "ataoja-police-station";
  state.currentLocationId = "destination";
  show();
  expect(screen.getByTestId("venue-scene")).toHaveTextContent("ataoja-police-station");
  expect(state.navigate).not.toHaveBeenCalled();
});

it("keeps the default district arrival when no station was selected", () => {
  state.slug = "government-area";
  state.currentLocationId = "destination";
  show();
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  expect(state.navigate).toHaveBeenCalledWith({ to: "/neighborhood", replace: true });
});

it("does not show the scene before the server confirms station arrival", () => {
  state.slug = "government-area";
  state.landmark = "ataoja-police-station";
  show();
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Choose destination" })).toBeEnabled();
});

it("opens the studio once the saved Oja-Oba district arrival is confirmed", () => {
  state.slug = "oja-oba";
  state.landmark = "hair-salon-tailor";
  state.currentLocationId = "destination";
  show();
  expect(screen.getByTestId("venue-scene")).toHaveTextContent("hair-salon-tailor");
  expect(state.navigate).not.toHaveBeenCalled();
});

it("keeps district travel required before opening the studio", () => {
  state.slug = "oja-oba";
  state.landmark = "hair-salon-tailor";
  show();
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Choose destination" })).toBeEnabled();
});

it("preserves the studio selection for trips that depart from home", async () => {
  state.slug = "oja-oba";
  state.landmark = "hair-salon-tailor";
  state.homeCheck.mockResolvedValue(true);
  show();
  selectDestination();
  await confirmTravel();
  expect(peekPendingDepartureFromHome()).toMatchObject({
    locationId: "destination",
    landmark: "hair-salon-tailor",
  });
  expect(state.travel).not.toHaveBeenCalled();
});

it("opens the hardware depot only after arrival at its saved supplier location", () => {
  state.slug = HARDWARE_DEPOT_SLUG;
  state.currentLocationId = "destination";
  show(HARDWARE_DEPOT_LOCATION);
  expect(screen.getByTestId("venue-scene")).toHaveTextContent(HARDWARE_DEPOT_SLUG);
  expect(state.navigate).not.toHaveBeenCalled();
});

it("preserves the hardware depot destination when travelling from home", async () => {
  state.slug = HARDWARE_DEPOT_SLUG;
  state.homeCheck.mockResolvedValue(true);
  show(HARDWARE_DEPOT_LOCATION);
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  selectDestination();
  await confirmTravel();
  expect(peekPendingDepartureFromHome()).toMatchObject({
    locationId: "destination",
    venueSlug: HARDWARE_DEPOT_SLUG,
  });
  expect(state.travel).not.toHaveBeenCalled();
});

it("opens the Buka compound only after confirmed arrival in City Centre", () => {
  state.slug = "city-centre";
  state.landmark = "olaiya-buka";
  state.currentLocationId = "destination";
  show();
  expect(screen.getByTestId("venue-scene")).toHaveTextContent("olaiya-buka");
  expect(state.navigate).not.toHaveBeenCalled();
});

it("preserves the Buka pin when travel starts at home", async () => {
  state.slug = "city-centre";
  state.landmark = "olaiya-buka";
  state.homeCheck.mockResolvedValue(true);
  show();
  expect(screen.queryByTestId("venue-scene")).not.toBeInTheDocument();
  selectDestination();
  await confirmTravel();
  expect(peekPendingDepartureFromHome()).toMatchObject({
    locationId: "destination",
    landmark: "olaiya-buka",
  });
  expect(state.travel).not.toHaveBeenCalled();
});
