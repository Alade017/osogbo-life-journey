import { act, fireEvent, render as renderUi, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocationVenueScene } from "@/components/game/LocationVenueScene";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { StrictMode } from "react";
import type { VenueFixture } from "@/lib/location-venue-designs";

const sceneMock = vi.hoisted(() => ({
  renderChildren: false,
  furnitureRender: vi.fn(),
  failingKind: null as string | null,
  pendingKind: null as string | null,
  pendingPromise: null as Promise<void> | null,
}));

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: import("react").ReactNode }) => (
    <div data-testid="venue-canvas">{sceneMock.renderChildren ? children : null}</div>
  ),
}));

vi.mock("@/components/3d/VenueFurniture", () => ({
  VenueFurnitureModel: ({ kind }: { kind: string }) => {
    sceneMock.furnitureRender(kind);
    if (kind === sceneMock.failingKind) {
      throw new Error("Furniture model unavailable");
    }
    if (kind === sceneMock.pendingKind && sceneMock.pendingPromise) {
      throw sceneMock.pendingPromise;
    }
    return <div data-testid={`furniture-${kind}`} />;
  },
}));

beforeEach(() => {
  sceneMock.furnitureRender.mockClear();
  sceneMock.renderChildren = false;
  sceneMock.failingKind = null;
  sceneMock.pendingKind = null;
  sceneMock.pendingPromise = null;
});
vi.mock("@/components/3d/WorldScene", () => ({
  WorldCamera: () => null,
  WorldLighting: () => null,
  WorldMaterial: () => null,
}));

vi.mock("@/components/3d/VenueEnvironment", () => ({
  VenueEnvironment: () => <div data-testid="venue-environment-ready" />,
}));

describe("location venue scene", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the dedicated veterinary clinic even with a saved hospital name", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    render(
      <QueryClientProvider client={client}>
        <LocationVenueScene slug="general-hospital" locationName="General Hospital" immersive />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Osun Veterinary Clinic" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Enter clinic" })).toBeEnabled();
    expect(screen.getByTestId("venue-canvas")).toBeInTheDocument();
  });

  it("walks through Osun High Court using the saved court destination", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const openActivities = vi.fn();
    const originalMatchMedia = window.matchMedia;
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...originalMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="civic-court"
            locationName="Civic Court"
            immersive
            onOpenActivities={openActivities}
          />
        </QueryClientProvider>,
      );
      expect(await screen.findByRole("heading", { name: "Osun High Court" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Enter courthouse" }));
      fireEvent.click(await screen.findByRole("button", { name: "Public registry" }));
      fireEvent.click(await screen.findByRole("button", { name: "Open court activities" }));
      expect(openActivities).toHaveBeenCalledOnce();

      fireEvent.click(screen.getByRole("button", { name: "Up to first floor" }));
      fireEvent.click(await screen.findByRole("button", { name: "Law reading room" }));
      expect(await screen.findByText(/Browse the display shelves/)).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Down to public registry" }));
      fireEvent.click(await screen.findByRole("button", { name: "Return to forecourt" }));
      expect(await screen.findByRole("button", { name: "Enter courthouse" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
    }
  });

  it("hands off to existing meal offers after reaching a Riverside counter", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const openFoodMenu = vi.fn();
    const matchMedia = window.matchMedia;
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...matchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="riverside-food-court"
            locationName="Riverside Food Court"
            onOpenFoodMenu={openFoodMenu}
            immersive
          />
        </QueryClientProvider>,
      );
      expect(await screen.findByRole("heading", { name: "Riverside Food Court" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Enter food court" }));
      fireEvent.click(await screen.findByRole("button", { name: "Suya & Grill" }));
      const viewMeals = await screen.findByRole("button", { name: "View available meals" });
      expect(openFoodMenu).not.toHaveBeenCalled();
      fireEvent.click(viewMeals);
      expect(openFoodMenu).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByRole("button", { name: "Return to deck" }));
      expect(await screen.findByRole("button", { name: "Enter food court" })).toBeEnabled();
      expect(screen.queryByRole("button", { name: "View available meals" })).toBeNull();
    } finally {
      reducedMotion.mockRestore();
    }
  });

  it("walks from the drinks depot forecourt through cold storage and back to dispatch", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="oja-oba-drinks-depot"
            locationName="Oja-Oba Drinks Depot"
            immersive
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter showroom" }));
      fireEvent.click(await screen.findByRole("button", { name: "Cold room" }));
      expect(await screen.findByText(/glass-fronted refrigerators/)).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Wholesale counter" }));
      expect(await screen.findByRole("button", { name: "Browse bulk stock" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Exit to loading bay" }));
      expect(await screen.findByRole("button", { name: "Loading bay" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
      client.clear();
    }
  });

  it("ends its single loading indicator and keeps room controls interactive on fallback", () => {
    vi.useFakeTimers();
    render(<LocationVenueScene slug="town-market" locationName="Town Market" />);

    expect(screen.getByText("Opening the venue")).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("status")
        .filter((node) => node.textContent?.includes("Opening the venue")),
    ).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    expect(screen.getByText("The interior is taking longer than expected.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
    expect(screen.queryByText("Opening the venue")).not.toBeInTheDocument();
    expect(screen.getByText(/The scene could not load/)).toBeInTheDocument();
    expect(screen.queryByTestId("venue-canvas")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Market table" }));
    expect(screen.getByRole("button", { name: "Market table" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("A central display table.")).toBeInTheDocument();
  });
});

it("keeps transit planning and fixture controls available when WebGL fails", () => {
  vi.useFakeTimers();
  render(<LocationVenueScene slug="transit-park" locationName="Transit Park" />);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  fireEvent.click(screen.getByRole("button", { name: "Ticket counter" }));
  expect(screen.getByRole("button", { name: "Ticket counter" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("link", { name: "Choose destination" })).toHaveAttribute("href", "/map");
  fireEvent.click(screen.getByText("Preferred transport"));
  fireEvent.click(screen.getByRole("button", { name: "Danfo" }));
  expect(screen.getByRole("link", { name: "Choose destination" })).toHaveAttribute(
    "href",
    "/map?transport=danfo",
  );
  vi.useRealTimers();
});

it.each([
  ["cedar-bank", "Cedar Bank", "Information screen"],
  ["meridian-bank", "Meridian Bank", "Self-service kiosk"],
])("keeps %s features and banking handoff usable without WebGL", (slug, name, feature) => {
  vi.useFakeTimers();
  const openBank = vi.fn();
  render(<LocationVenueScene slug={slug} locationName={name} onBankServices={openBank} />);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  fireEvent.click(screen.getByRole("button", { name: feature }));
  expect(screen.getByRole("button", { name: feature })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Access bank services" }));
  expect(openBank).toHaveBeenCalledTimes(1);
});

it("keeps market fixture selection and server-offer handoff available without WebGL", () => {
  vi.useFakeTimers();
  const browse = vi.fn();
  render(<LocationVenueScene slug="oja-oba" locationName="Oja-Oba" onBrowseMarket={browse} />);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  fireEvent.click(screen.getByRole("button", { name: "Household goods display" }));
  expect(screen.getByRole("button", { name: "Household goods display" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(
    screen.getByText("A shared display table for practical household items."),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Browse market offers" }));
  expect(browse).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ to, children, ...props }: { to: string; children: import("react").ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
it("keeps workplace features, jobs and courses accessible when WebGL fails", () => {
  vi.useFakeTimers();
  render(<LocationVenueScene slug="harvest-tech-hub" locationName="Elegance Tech Hub" />);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  fireEvent.click(screen.getByRole("button", { name: "Training table" }));
  expect(screen.getByRole("button", { name: "Training table" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("link", { name: "Jobs & shifts" })).toHaveAttribute("href", "/jobs");
  expect(screen.getByRole("link", { name: "Courses" })).toHaveAttribute("href", "/education");
  vi.useRealTimers();
});

it("cancels the loading timer when the scene becomes ready", async () => {
  vi.useFakeTimers();
  const clearTimer = vi.spyOn(window, "clearTimeout");
  const { rerender } = render(<LocationVenueScene slug="town-market" locationName="Town Market" />);
  expect(screen.getByText("Opening the venue")).toBeInTheDocument();
  try {
    await act(async () => {
      sceneMock.renderChildren = true;
      rerender(<LocationVenueScene slug="town-market" locationName="Town Market" />);
    });
    expect(screen.getByTestId("venue-environment-ready")).toBeInTheDocument();
    expect(screen.queryByText("Opening the venue")).not.toBeInTheDocument();
    expect(clearTimer).toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(
      screen.queryByText("The interior is taking longer than expected."),
    ).not.toBeInTheDocument();
  } finally {
    clearTimer.mockRestore();
    vi.useRealTimers();
  }
});

it("preserves manual fallback when venue details change", () => {
  const { rerender } = render(<LocationVenueScene slug="town-market" locationName="Town Market" />);
  fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
  rerender(<LocationVenueScene slug="town-market" locationName="Updated Town Market" />);
  expect(screen.queryByTestId("venue-canvas")).not.toBeInTheDocument();
  expect(screen.queryByText("Opening the venue")).not.toBeInTheDocument();
  expect(screen.getByText(/The scene could not load/)).toBeInTheDocument();
});

it("starts a fresh loading lifecycle for a different venue", () => {
  const { rerender } = render(<LocationVenueScene slug="town-market" locationName="Town Market" />);
  fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
  rerender(<LocationVenueScene slug="transit-park" locationName="Transit Park" />);
  expect(screen.getByTestId("venue-canvas")).toBeInTheDocument();
  expect(screen.getByText("Opening the venue")).toBeInTheDocument();
  expect(screen.queryByText(/The scene could not load/)).not.toBeInTheDocument();
});

it("isolates furniture failures without disabling the venue", () => {
  sceneMock.renderChildren = true;
  sceneMock.failingKind = "table";
  const design = {
    ...getLocationVenueDesign("unknown-location", "Test Venue"),
    fixtures: [
      {
        id: "test-table",
        kind: "table" as const,
        label: "Test table",
        detail: "Table details",
        position: [0, 0] as [number, number],
      },
      {
        id: "test-seat",
        kind: "seat" as const,
        label: "Test seat",
        detail: "Seat details",
        position: [2, 0] as [number, number],
      },
    ],
  };
  render(<LocationVenueScene slug="unknown-location" locationName="Test Venue" design={design} />);
  expect(screen.getByTestId("venue-canvas")).toBeInTheDocument();
  expect(screen.queryByTestId("furniture-table")).not.toBeInTheDocument();
  expect(screen.getByTestId("furniture-seat")).toBeInTheDocument();
  expect(screen.queryByText("Opening the venue")).not.toBeInTheDocument();
  expect(screen.queryByText(/The scene could not load/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Test table" }));
  expect(screen.getByText("Table details")).toBeInTheDocument();
});

function makeFixture(id: string, kind: VenueFixture["kind"]): VenueFixture {
  return { id, kind, label: id, detail: `${id} details`, position: [0, 0] };
}

function renderVenue(fixtures: VenueFixture[]) {
  return (
    <LocationVenueScene
      slug="unknown-location"
      locationName="Test Venue"
      design={{
        ...getLocationVenueDesign("unknown-location", "Test Venue"),
        fixtures,
      }}
    />
  );
}

function suspendFurniture(kind: string) {
  let resolve!: () => void;
  sceneMock.pendingKind = kind;
  sceneMock.pendingPromise = new Promise<void>((complete) => {
    resolve = complete;
  });

  return async () => {
    await act(async () => {
      sceneMock.pendingKind = null;
      sceneMock.pendingPromise = null;
      resolve();
    });
  };
}

describe("optional furniture readiness", () => {
  const table = makeFixture("Test table", "table");
  const seat = makeFixture("Test seat", "seat");
  const planter = makeFixture("Test planter", "planter");
  const loadingMessage = "Some furnishings are still loading.";
  const failureMessage = "Some furnishings are unavailable.";

  beforeEach(() => {
    vi.useRealTimers();
    sceneMock.renderChildren = true;
  });

  it("hides optional status when all furniture is ready", () => {
    render(renderVenue([table, seat]));
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
    expect(screen.queryByText(failureMessage)).not.toBeInTheDocument();
  });

  it("keeps the venue interactive while furniture loads", async () => {
    const complete = suspendFurniture("table");
    render(renderVenue([table, seat]));
    expect(screen.getByText(loadingMessage)).toBeInTheDocument();
    expect(screen.queryByText("Opening the venue")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Test seat" }));
    expect(screen.getByRole("button", { name: "Test seat" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await complete();
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
  });

  it("reports furniture failure without disabling the venue", () => {
    sceneMock.failingKind = "table";
    render(renderVenue([table, seat]));
    expect(screen.getByText(failureMessage)).toBeInTheDocument();
    expect(screen.getByTestId("furniture-seat")).toBeInTheDocument();
    expect(screen.queryByText(/The scene could not load/)).not.toBeInTheDocument();
  });

  it("preserves failed readiness under Strict Mode", () => {
    sceneMock.failingKind = "table";
    render(<StrictMode>{renderVenue([table, seat])}</StrictMode>);
    expect(screen.getByText(failureMessage)).toBeInTheDocument();
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
  });

  it("excludes unsupported fixtures", () => {
    render(renderVenue([planter]));
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
    expect(screen.queryByText(failureMessage)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Test planter" })).toBeInTheDocument();
  });

  it("clears failure status when a fixture is removed", () => {
    sceneMock.failingKind = "table";
    const { rerender } = render(renderVenue([table, seat]));
    expect(screen.getByText(failureMessage)).toBeInTheDocument();
    rerender(renderVenue([seat]));
    expect(screen.queryByText(failureMessage)).not.toBeInTheDocument();
  });

  it("starts a fresh lifecycle for reintroduced furniture", async () => {
    const { rerender } = render(renderVenue([table, seat]));
    rerender(renderVenue([seat]));
    const complete = suspendFurniture("table");
    rerender(renderVenue([table, seat]));
    expect(screen.getByText(loadingMessage)).toBeInTheDocument();
    await complete();
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
  });

  it("does not rerender unrelated furniture when selection changes", () => {
    const screenFixture = makeFixture("Test screen", "screen");

    render(renderVenue([table, seat, screenFixture]));
    sceneMock.furnitureRender.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "Test seat" }));

    expect(sceneMock.furnitureRender).toHaveBeenCalledWith("table");
    expect(sceneMock.furnitureRender).toHaveBeenCalledWith("seat");
    expect(sceneMock.furnitureRender).not.toHaveBeenCalledWith("screen");
    expect(screen.getByRole("button", { name: "Test seat" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("does not rerender ready furniture when another model finishes loading", async () => {
    const complete = suspendFurniture("table");

    render(renderVenue([table, seat]));
    sceneMock.furnitureRender.mockClear();

    await complete();

    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
    expect(sceneMock.furnitureRender).toHaveBeenCalledWith("table");
    expect(sceneMock.furnitureRender).not.toHaveBeenCalledWith("seat");
  });

  it("hides optional status during manual fallback", () => {
    sceneMock.renderChildren = false;
    render(renderVenue([table, seat]));
    fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
    expect(screen.queryByText(loadingMessage)).not.toBeInTheDocument();
    expect(screen.queryByText(failureMessage)).not.toBeInTheDocument();
    expect(screen.queryByTestId("venue-canvas")).not.toBeInTheDocument();
  });
});

describe("venue scene transitions", () => {
  beforeEach(() => {
    vi.useRealTimers();
    sceneMock.renderChildren = false;
  });

  function enterFallback() {
    fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
  }

  function expectFreshScene() {
    expect(screen.getByTestId("venue-canvas")).toBeInTheDocument();
    expect(screen.getByText("Opening the venue")).toBeInTheDocument();
    expect(screen.queryByText(/The scene could not load/)).not.toBeInTheDocument();
  }

  it("resets fallback when switching shops", () => {
    const { rerender } = render(
      <LocationVenueScene slug="unknown-location" locationName="Test Venue" shopSlug="shop-a" />,
    );
    enterFallback();
    rerender(
      <LocationVenueScene slug="unknown-location" locationName="Test Venue" shopSlug="shop-b" />,
    );
    expectFreshScene();
  });

  it("resets fallback when the server location changes", () => {
    const { rerender } = render(
      <LocationVenueScene
        slug="unknown-location"
        locationName="Test Venue"
        locationId="location-a"
      />,
    );
    enterFallback();
    rerender(
      <LocationVenueScene
        slug="unknown-location"
        locationName="Test Venue"
        locationId="location-b"
      />,
    );
    expectFreshScene();
  });

  it("resets fallback when the scene kind changes", () => {
    const design = getLocationVenueDesign("unknown-location", "Test Venue");
    const { rerender } = render(
      <LocationVenueScene slug="unknown-location" locationName="Test Venue" design={design} />,
    );
    enterFallback();
    rerender(
      <LocationVenueScene
        slug="unknown-location"
        locationName="Test Venue"
        design={{ ...design, scene: "market" }}
      />,
    );
    expectFreshScene();
  });

  it("preserves fallback when presentation changes", () => {
    const design = getLocationVenueDesign("unknown-location", "Test Venue");
    const { rerender } = render(
      <LocationVenueScene slug="unknown-location" locationName="Test Venue" design={design} />,
    );
    enterFallback();
    rerender(
      <LocationVenueScene
        slug="unknown-location"
        locationName="Updated Venue"
        design={{ ...design, accentColor: "#ffffff" }}
      />,
    );
    expect(screen.queryByTestId("venue-canvas")).not.toBeInTheDocument();
    expect(screen.getByText(/The scene could not load/)).toBeInTheDocument();
  });

  it("starts a fresh loading timeout after transition", () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(
        <LocationVenueScene slug="unknown-location" locationName="Test Venue" shopSlug="shop-a" />,
      );
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      rerender(
        <LocationVenueScene slug="unknown-location" locationName="Test Venue" shopSlug="shop-b" />,
      );
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(
        screen.queryByText("The interior is taking longer than expected."),
      ).not.toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.getByText("The interior is taking longer than expected.")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
  it("opens activities from the Event Centre check-in desk after arrival", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const onOpenActivities = vi.fn();
    const originalMatchMedia = window.matchMedia;
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...originalMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="central-church"
            locationName="Community Event Centre"
            immersive
            onOpenActivities={onOpenActivities}
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter event hall" }));
      fireEvent.click(await screen.findByRole("button", { name: "Check-in desk" }));
      fireEvent.click(await screen.findByRole("button", { name: "View venue activities" }));
      expect(onOpenActivities).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByRole("button", { name: "Stage viewing area" }));
      expect(await screen.findByText("View the stage from the public aisle.")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Dance floor" }));
      expect(
        await screen.findByText("The open floor at the heart of the banquet room."),
      ).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Up to lounge" }));
      fireEvent.click(await screen.findByRole("button", { name: "Terrace" }));
      expect(
        await screen.findByText("The open terrace overlooks the arrival plaza."),
      ).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Down to foyer" }));
      await screen.findByRole("button", { name: "Check-in desk" });
      fireEvent.click(screen.getByRole("button", { name: "Return to plaza" }));
      expect(await screen.findByRole("button", { name: "Enter event hall" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
    }
  });

  it("walks through the Electronics World entrance and connects the service desk", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    const openServices = vi.fn();

    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="post-office-cafe"
            locationName="Electronics World"
            immersive
            onOpenActivities={openServices}
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter showroom" }));
      fireEvent.click(await screen.findByRole("button", { name: "TV wall" }));
      expect(await screen.findByText(/Compare the television display sizes/)).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: "Service desk" }));
      fireEvent.click(await screen.findByRole("button", { name: "View venue services" }));
      expect(openServices).toHaveBeenCalledOnce();

      fireEvent.click(screen.getByRole("button", { name: "Return to forecourt" }));
      expect(await screen.findByRole("button", { name: "Enter showroom" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
    }
  });

  it("walks into PrimeRide, visits both floors, and returns to the forecourt", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], { id: "test", name: "Visitor", gender: "male" });
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));

    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene slug="car-dealership" locationName="PrimeRide" immersive />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Walk to entrance" }));
      expect(await screen.findByText("Tap the floor to walk or approach a vehicle.")).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: "Service bays" }));
      expect(
        await screen.findByText("Two service bays for inspection and handover."),
      ).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "First floor" }));
      fireEvent.click(await screen.findByRole("button", { name: "Finance suites" }));
      expect(await screen.findByText("Consultation desks and a meeting suite.")).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: "Ground floor" }));
      expect(await screen.findByRole("button", { name: "First floor" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Walk to exit" }));
      expect(await screen.findByText("You are outside the dealership.")).toBeVisible();
    } finally {
      reducedMotion.mockRestore();
    }
  });

  it("walks into Ataoja, reaches the report desk and views the staff wing from intake", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    const openServices = vi.fn();
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="ataoja-police-station"
            locationName="Ataoja Police Station"
            immersive
            onOpenActivities={openServices}
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter charge office" }));
      fireEvent.click(await screen.findByRole("button", { name: "Incident reports" }));
      fireEvent.click(await screen.findByRole("button", { name: "View available services" }));
      expect(openServices).toHaveBeenCalledOnce();

      fireEvent.click(screen.getByRole("button", { name: "Staff entrance" }));
      fireEvent.click(await screen.findByRole("button", { name: "View staff wing" }));
      expect(await screen.findByText("Investigations and custody cutaway")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Return to public intake" }));
      fireEvent.click(screen.getByRole("button", { name: "Return to forecourt" }));
      expect(await screen.findByRole("button", { name: "Enter charge office" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
      client.clear();
    }
  });

  it("walks between the salon and tailoring zones from the shared reception", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="hair-salon-tailor"
            locationName="Hair Salon & Tailor"
            immersive
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter studio" }));
      fireEvent.click(await screen.findByRole("button", { name: "Reception" }));
      fireEvent.click(await screen.findByRole("button", { name: "Visit salon" }));
      expect(await screen.findByText(/styling chairs sit beside/)).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Fitting area" }));
      expect(await screen.findByText(/timber fitting area has full-length mirrors/)).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Return to forecourt" }));
      expect(await screen.findByRole("button", { name: "Enter studio" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
      client.clear();
    }
  });

  it("walks through the beauty salon to the sauna and leaves by the garden door", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene slug="olaiya-barber" locationName="Beauty Salon & Spa" immersive />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter main doors" }));
      fireEvent.click(await screen.findByRole("button", { name: "Cedar sauna" }));
      expect(await screen.findByText("At Cedar sauna")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Reception" }));
      expect(await screen.findByRole("button", { name: "Choose hairstyle" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Exit to garden" }));
      expect(await screen.findByRole("button", { name: "Enter garden door" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
      client.clear();
    }
  });

  it("opens the Oja-Oba Mosque courtyard, prayer hall and mezzanine", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const motion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="osogbo-central-mosque"
            locationName="Oja-Oba Mosque"
            immersive
          />
        </QueryClientProvider>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Enter prayer hall" }));
      expect(await screen.findByRole("list", { name: "Prayers" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Ablution atrium" }));
      fireEvent.click(screen.getByRole("button", { name: "Up to mezzanine" }));
      expect(await screen.findByRole("button", { name: "Library" })).toBeEnabled();
      expect(screen.queryByRole("list", { name: "Prayers" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Down to prayer hall" }));
      expect(await screen.findByRole("button", { name: "Return to courtyard" })).toBeEnabled();
    } finally {
      motion.mockRestore();
      client.clear();
    }
  });

  it("connects the fabric mill’s compound, packing floor and trade counter", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["character"], null);
    client.setQueryData(["equipment"], []);
    const reducedMotion = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
      ...({} as MediaQueryList),
      media,
      matches: true,
    }));
    try {
      render(
        <QueryClientProvider client={client}>
          <LocationVenueScene
            slug="oja-oba-fabric-mill"
            locationName="Oja-Oba Fabric Mill"
            locationId="fabric-mill"
            immersive
          />
        </QueryClientProvider>,
      );
      expect(await screen.findByRole("heading", { name: "Oja-Oba Fabric Mill" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Enter through dispatch" }));
      fireEvent.click(await screen.findByRole("button", { name: "Packing station" }));
      expect(await screen.findByText(/Bundles go through the dispatch door/)).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Trade counter" }));
      expect(await screen.findByRole("button", { name: "Browse bulk stock" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Use front entrance" }));
      expect(await screen.findByRole("button", { name: "Loading bay" })).toBeEnabled();
    } finally {
      reducedMotion.mockRestore();
      client.clear();
    }
  });
});

// The venues read the character and equipment through React Query, so each render gets its own client.
function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderUi(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

it("allows an explicit venue exit when the 3D scene is unavailable", () => {
  const onExit = vi.fn();
  render(<LocationVenueScene slug="unknown-location" locationName="Test Venue" onExit={onExit} />);
  fireEvent.click(screen.getByRole("button", { name: "Continue without 3D" }));
  fireEvent.click(screen.getByRole("button", { name: "Exit venue" }));
  expect(onExit).toHaveBeenCalledTimes(1);
});
