import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { PlayerState } from "@/lib/player-state";

const queryData = {
  character: { occupation_preference: "preferred-job" },
  playerSkills: [{ id: "skill-1", skill_slug: "cooking", level: 2, experience: 45 }],
  npcRelationships: [{ id: "relationship-1", npc_id: "npc-1", friendship: 12, trust: 9 }],
  npcs: [{ id: "npc-1", name: "Abeni" }],
  jobs: [
    {
      id: "job-1",
      slug: "current-job",
      name: "Shop Assistant",
      description: "Works at a local shop.",
    },
    { id: "job-2", slug: "preferred-job", name: "Teacher", description: "Preferred career path." },
  ],
  myJobs: [
    { id: "employment-1", job_id: "job-1", is_current: true, career_level: 3, times_performed: 8 },
  ],
};

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    onClick,
    className,
  }: {
    to: string;
    children: ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock("@tanstack/react-query", () => ({
  queryOptions: (options: object) => options,
  useQuery: (options: { queryKey: [keyof typeof queryData] }) => ({
    data: queryData[options.queryKey[0]],
  }),
}));
vi.mock("@/components/game/GameTimeProvider", () => ({
  useGameTime: () => ({
    ready: true,
    simulation: {
      needs: { hunger: 80, energy: 75, hygiene: 70, bladder: 80, fun: 65, social: 60 },
    },
  }),
}));
vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => {
    const chains = [
      {
        id: "chain-1",
        title: "Visit the market",
        description: "Explore the local market.",
        claimed: false,
        steps: [
          {
            id: "step-1",
            position: 1,
            title: "Visit the market",
            metric: "distinct_locations",
            target: 1,
            progress: 0,
            completed: false,
          },
        ],
      },
    ];
    return {
      data: chains,
      chains,
      current: null,
      counts: { done: 0, total: 1, ready: 0 },
      isChainReady: () => false,
    };
  },
}));
vi.mock("@/lib/game", () => ({
  q: {
    character: () => ({ queryKey: ["character"] }),
    playerSkills: () => ({ queryKey: ["playerSkills"] }),
    npcRelationships: () => ({ queryKey: ["npcRelationships"] }),
    npcs: () => ({ queryKey: ["npcs"] }),
    jobs: () => ({ queryKey: ["jobs"] }),
    myJobs: () => ({ queryKey: ["myJobs"] }),
  },
}));
vi.mock("@/components/game/CharacterViewPanel", () => ({
  CharacterViewPanel: () => <div data-testid="character-wardrobe">Character wardrobe editor</div>,
}));
vi.mock("@/components/game/GameInventoryPanel", () => ({
  GameInventoryPanel: () => <div data-testid="inventory-panel">Saved inventory content</div>,
}));
vi.mock("@/components/3d/CharacterPreview", () => ({
  CharacterPreview: () => <div data-testid="character-preview" />,
}));

import { PlayerLifeHub } from "@/components/game/PlayerLifeHub";

const player = {
  id: "player-1",
  name: "Malik",
  level: 4,
  cash: 2500,
  reputation: 18,
  location: { name: "Olaiya" },
  gender: "male",
  avatar: {},
  equipment: [],
} as unknown as PlayerState;

afterEach(() => {
  vi.restoreAllMocks();
});

it("renders saved mission, skill, relationship, and current employment records", () => {
  render(<PlayerLifeHub player={player} open initialTab="profile" onClose={vi.fn()} />);

  fireEvent.click(screen.getByRole("button", { name: "Goals" }));
  expect(screen.getByText("Visit the market")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Skills" }));
  expect(screen.getByText("Cooking")).toBeInTheDocument();
  expect(screen.getByText("Level 2 · 45 XP")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "People" }));
  expect(screen.getByText("Abeni")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Career" }));
  expect(screen.getByText("Shop Assistant")).toBeInTheDocument();
  expect(screen.getByText("Career level 3")).toBeInTheDocument();
});

it("keeps Settings out of the profile hub, since it is now a phone app", () => {
  render(<PlayerLifeHub player={player} open onClose={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Open full settings/ })).not.toBeInTheDocument();
});

it("does not let the synthetic click after a downward drag undo sheet collapse", () => {
  Object.defineProperty(HTMLElement.prototype, "setPointerCapture", {
    configurable: true,
    value: vi.fn(),
  });
  render(<PlayerLifeHub player={player} open initialTab="profile" onClose={vi.fn()} />);
  const handle = screen.getByRole("button", { name: "Expand player hub" });
  fireEvent.click(handle);
  expect(document.querySelector(".player-hub-sheet")).toHaveClass("is-expanded");

  fireEvent.pointerDown(handle, { pointerId: 1, clientY: 100 });
  fireEvent.pointerMove(handle, { pointerId: 1, clientY: 160 });
  fireEvent.pointerUp(handle, { pointerId: 1, clientY: 160 });
  fireEvent.click(handle);

  expect(document.querySelector(".player-hub-sheet")).not.toHaveClass("is-expanded");
});

it("moves keyboard focus into the hub and keeps Tab navigation inside it", () => {
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue({ length: 1 } as DOMRectList);
  render(<PlayerLifeHub player={player} open initialTab="profile" onClose={vi.fn()} />);

  const close = screen.getByRole("button", { name: "Close player hub" });
  const handle = screen.getByRole("button", { name: "Expand player hub" });
  const lastTab = screen.getByRole("button", { name: "Career" });
  expect(document.activeElement).toBe(close);

  lastTab.focus();
  fireEvent.keyDown(lastTab, { key: "Tab" });
  expect(document.activeElement).toBe(handle);
});

it("opens Inventory as a tab inside the player hub", async () => {
  render(<PlayerLifeHub player={player} open initialTab="profile" onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  expect(await screen.findByTestId("inventory-panel")).toHaveTextContent("Saved inventory content");
  expect(screen.getByRole("dialog", { name: "Player life hub" })).toBeInTheDocument();
});
