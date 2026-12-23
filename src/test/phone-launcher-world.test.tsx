import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PhoneLauncher } from "@/components/game/PhoneLauncher";
import { NotificationsPopup } from "@/components/game/NotificationsPopup";
const state = vi.hoisted(() => ({ navigate: vi.fn(), href: "/jobs" }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => state.navigate,
  useLocation: ({ select }: { select: (location: { href: string }) => unknown }) =>
    select({ href: state.href }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/lib/game", () => ({
  q: {
    notifications: () => ({}),
    profile: () => ({ queryKey: ["profile"], queryFn: async () => null }),
  },
  rpc: { markRead: vi.fn() },
  useGameAction: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/lib/game-audio", () => ({ playGameSound: vi.fn() }));
vi.mock("@/hooks/use-live-clock", () => ({ useLiveClock: () => null }));
vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => ({
    data: [],
    chains: [],
    current: null,
    counts: { done: 0, total: 0, ready: 0 },
    isChainReady: () => false,
  }),
}));
vi.mock("@/hooks/use-mission-claim", () => ({ useMissionClaim: () => ({ mutate: vi.fn() }) }));
vi.mock("@/components/game/CareerLifeApp", () => ({
  CareerLifeApp: () => <div>Career HUD content</div>,
}));
vi.mock("@/components/game/phone/GalleryApp", () => ({
  default: () => <div>Gallery app content</div>,
}));
vi.mock("@/components/game/phone/CityServicesApp", () => ({
  default: () => <div>City Services content</div>,
}));
vi.mock("@/components/game/phone/MyEstateApp", () => ({
  default: () => <div>My Estate content</div>,
}));
vi.mock("@/routes/_authenticated/_game/property", () => ({
  PropertyPage: ({ focusedPropertyId }: { focusedPropertyId?: string }) => (
    <div>Owned home: {focusedPropertyId}</div>
  ),
}));
vi.mock("@/routes/_authenticated/_game/real-estate", () => ({
  RealEstatePage: ({ focusedPropertyId }: { focusedPropertyId?: string }) => (
    <div>Listing: {focusedPropertyId}</div>
  ),
}));
vi.mock("@/components/game/phone/PropertyExchangeApp", () => ({
  default: () => <div>Property Exchange content</div>,
}));
vi.mock("@/components/game/phone/PhoneMapApp", () => ({
  PhoneMapApp: () => (
    <div>
      Map HUD content <a href="/map">Open full city map</a>
    </div>
  ),
}));
beforeEach(() => {
  state.href = "/jobs";
  vi.clearAllMocks();
});
afterEach(cleanup);

it("opens the Map directory in the phone and travels only on explicit map selection", async () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  fireEvent.click(screen.getByRole("button", { name: "Open Map" }));
  expect(await screen.findByText("Map HUD content")).toBeVisible();
  expect(state.navigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("link", { name: "Open full city map" }));
  expect(state.navigate).toHaveBeenCalledWith({ href: "/map" });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(document.querySelector("canvas")).toBeNull();
});

it("redirects external neighborhood and friend-home requests without opening a phone world", () => {
  render(<PhoneLauncher />);
  for (const [app, search, href] of [
    ["Neighborhood", "", "/neighborhood"],
    ["Home", "?visit=friend-1", "/home?visit=friend-1"],
  ]) {
    fireEvent(window, new CustomEvent("osogbo-open-phone-app", { detail: { app, search } }));
    expect(state.navigate).toHaveBeenLastCalledWith({ href });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  }
});

it("opens the requested housing app with the property selected on the map", async () => {
  render(<PhoneLauncher />);
  for (const [app, property, content] of [
    ["Find homes", "vacant-42", "Listing: vacant-42"],
    ["Property", "owned-17", "Owned home: owned-17"],
    ["Property", "owned-19", "Owned home: owned-19"],
  ] as const) {
    const search = "?" + new URLSearchParams({ property }).toString();
    fireEvent(window, new CustomEvent("osogbo-open-phone-app", { detail: { app, search } }));
    expect(await screen.findByText(content)).toBeVisible();
  }
  expect(state.navigate).not.toHaveBeenCalled();
});

it("dismisses an open phone after programmatic navigation to a world page", async () => {
  const view = render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  state.href = "/house";
  view.rerender(<PhoneLauncher />);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("keeps the navigation out of the phone so the handset shows only the phone", async () => {
  render(
    <PhoneLauncher
      dock={
        <nav aria-label="Game navigation">
          <button>Home</button>
        </nav>
      }
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveClass("phone-dialog-shell");
  expect(dialog.querySelector("nav")).toBeNull();
  expect(dialog.querySelector(".phone-dialog")).not.toBeNull();
  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("groups launcher apps into pages of sixteen and includes optional Shortcuts", () => {
  render(<PhoneLauncher shortcutEditor={<div>Editor</div>} />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));

  const pages = document.querySelectorAll(".phone-app-grid");
  expect(Array.from(pages, (page) => page.querySelectorAll(".phone-app").length)).toEqual([16, 13]);
  expect(pages[0]?.querySelector('[aria-label="Open Shortcuts"]')).not.toBeNull();
  expect(screen.getAllByRole("button", { name: /Go to app page/ })).toHaveLength(pages.length);
  expect(screen.getByRole("button", { name: "Go to app page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("repaginates and returns to the front when the launcher switches to compact mode", () => {
  const originalMatchMedia = window.matchMedia;
  const compactQuery = "(max-width: 360px), (orientation: landscape) and (max-height: 500px)";
  const listeners = new EventTarget();
  let matches = false;
  const matchMedia = vi.spyOn(window, "matchMedia");
  matchMedia.mockImplementation((query) => {
    const media = originalMatchMedia(query);
    if (query !== compactQuery) return media;
    return {
      ...media,
      matches,
      addEventListener: listeners.addEventListener.bind(listeners),
      removeEventListener: listeners.removeEventListener.bind(listeners),
    };
  });

  try {
    render(<PhoneLauncher />);
    fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
    const pages = screen.getByLabelText("Phone apps");
    Object.defineProperty(pages, "clientWidth", { configurable: true, value: 360 });
    pages.scrollLeft = 360;
    fireEvent.scroll(pages);
    expect(screen.getByRole("button", { name: "Go to app page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    act(() => {
      matches = true;
      listeners.dispatchEvent(new Event("change"));
    });

    expect(pages).toHaveAttribute("data-compact-launcher", "true");
    expect(
      Array.from(
        pages.querySelectorAll(".phone-app-grid"),
        (page) => page.querySelectorAll(".phone-app").length,
      ),
    ).toEqual([9, 9, 9, 1]);
    expect(pages.scrollLeft).toBe(0);
    expect(screen.getByRole("button", { name: "Go to app page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  } finally {
    matchMedia.mockRestore();
  }
});

it("tracks native horizontal scrolling and lets page buttons return to the front", async () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  const pages = screen.getByLabelText("Phone apps");
  const scrollTo = vi.fn();
  Object.defineProperty(pages, "clientWidth", { configurable: true, value: 360 });
  Object.defineProperty(pages, "scrollTo", { configurable: true, value: scrollTo });

  pages.scrollLeft = 360;
  fireEvent.scroll(pages);
  expect(screen.getByRole("button", { name: "Go to app page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  fireEvent.click(screen.getByRole("button", { name: "Go to app page 1" }));
  expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 0 }));

  const cancel = screen.getByRole("button", { name: "Cancel and close phone" });
  expect(screen.getByRole("dialog")).toContainElement(cancel);
  expect(document.querySelector(".phone-screen")).not.toContainElement(cancel);
  expect(cancel).toHaveTextContent("Cancel");
  expect(cancel.querySelector("svg")).not.toBeNull();
  expect(document.querySelector(".phone-status-camera")).not.toBeNull();
  fireEvent.click(cancel);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("shows app search on the front page only and resets paging when the query changes", () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  const search = screen.getByRole("searchbox", { name: "Search apps" });
  fireEvent.change(search, { target: { value: "  MY estate " } });
  expect(screen.getByRole("button", { name: "Open My Estate" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Open Market" })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("1 app found");

  fireEvent.change(search, { target: { value: "no matching app" } });
  expect(screen.getByRole("status")).toHaveTextContent("No apps match your search.");
  fireEvent.click(screen.getByRole("button", { name: "Clear app search" }));
  expect(search).toHaveFocus();
  expect(search).toHaveValue("");
  expect(screen.getByRole("button", { name: "Go to app page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const pages = screen.getByLabelText("Phone apps");
  Object.defineProperty(pages, "clientWidth", { configurable: true, value: 360 });
  pages.scrollLeft = 360;
  fireEvent.scroll(pages);
  expect(screen.queryByRole("searchbox", { name: "Search apps" })).not.toBeInTheDocument();

  pages.scrollLeft = 0;
  fireEvent.scroll(pages);
  expect(screen.getByRole("searchbox", { name: "Search apps" })).toBeInTheDocument();
});

it("keeps Profile out of the phone, adds Settings as an app and moves Notifications to the bell", () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  expect(screen.queryByRole("button", { name: "Open Profile" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Open Notifications" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Open Settings" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Notifications/ })).toBeInTheDocument();
  for (const app of ["Gallery", "Map", "Jobs and Career", "Bank", "Messages", "Support"]) {
    expect(screen.getByRole("button", { name: `Open ${app}` })).toBeInTheDocument();
  }
});

it("restores a Career HUD request without leaving the underlying world", async () => {
  state.href = "/house?hud=jobs";
  render(<PhoneLauncher open requestedNavigation={{ app: "Jobs and Career" }} />);
  expect(await screen.findByText("Career HUD content")).toBeVisible();
  expect(state.navigate).not.toHaveBeenCalled();
});

it("keeps the phone open on HUD-only URL changes and restores browser history selections", async () => {
  state.href = "/house?hud=jobs";
  const changed = vi.fn();
  const view = render(
    <PhoneLauncher open requestedNavigation={{ app: "Jobs and Career" }} onOpenChange={changed} />,
  );
  await screen.findByText("Career HUD content");
  state.href = "/house?hud=map";
  view.rerender(<PhoneLauncher open requestedNavigation={{ app: "Map" }} onOpenChange={changed} />);
  expect(await screen.findByText("Map HUD content")).toBeVisible();
  expect(changed).not.toHaveBeenCalledWith(false);
  state.href = "/house?hud=jobs";
  view.rerender(
    <PhoneLauncher open requestedNavigation={{ app: "Jobs and Career" }} onOpenChange={changed} />,
  );
  expect(await screen.findByText("Career HUD content")).toBeVisible();
  expect(state.navigate).not.toHaveBeenCalled();
});

it("publishes phone app and Back-to-apps changes to the URL owner", async () => {
  const selected = vi.fn();
  render(<PhoneLauncher open requestedNavigation={{ app: null }} onNavigationChange={selected} />);
  fireEvent.click(screen.getByRole("button", { name: "Open Jobs and Career" }));
  await screen.findByText("Career HUD content");
  expect(selected).toHaveBeenLastCalledWith({ app: "Jobs and Career" });
  fireEvent.click(screen.getByRole("button", { name: "Back to apps" }));
  expect(selected).toHaveBeenLastCalledWith({ app: null });
});

it("opens the replacement City Services and My Estate apps from the launcher", async () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  fireEvent.click(screen.getByRole("button", { name: "Open City Services" }));
  expect(await screen.findByText("City Services content")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Back to apps" }));
  fireEvent.click(screen.getByRole("button", { name: "Open My Estate" }));
  expect(await screen.findByText("My Estate content")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Open Activities" })).toBeNull();
});

it("routes legacy Nesta, Property and Property Exchange requests into My Estate", async () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));

  for (const app of ["Nesta", "Property", "Property Exchange"]) {
    fireEvent(window, new CustomEvent("osogbo-open-phone-app", { detail: { app } }));
    expect(await screen.findByText("My Estate content")).toBeVisible();
  }
});

it("opens the Camera app from the launcher and from the global shortcut event", async () => {
  render(<PhoneLauncher />);
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  fireEvent.click(screen.getByRole("button", { name: "Open Gallery" }));
  expect(await screen.findByText("Gallery app content")).toBeVisible();
  fireEvent(window, new CustomEvent("osogbo-open-phone-app", { detail: { app: "Gallery" } }));
  expect(await screen.findByText("Gallery app content")).toBeVisible();
});

it("opens the bell's notifications popup over the screen, outside the phone", async () => {
  render(
    <>
      <PhoneLauncher />
      <NotificationsPopup />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open in-game phone" }));
  fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
  expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close notifications" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Notifications/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close notifications" }));
  expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();
});
