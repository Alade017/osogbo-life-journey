import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MissionChips } from "@/components/game/MissionChips";

const chain = (id: string, title: string, description: string, done: number, total: number) => ({
  id,
  slug: id,
  title,
  description,
  rewardMoney: 20,
  rewardXp: 2,
  claimed: false,
  steps: Array.from({ length: total }, (_, i) => ({
    id: `${id}-${i}`,
    position: i + 1,
    title: `Step ${i + 1}`,
    metric: "jobs_started",
    target: 1,
    progress: i < done ? 1 : 0,
    completed: i < done,
  })),
});

vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => ({
    chains: [
      chain("c1", "Market errands", "Visit the market", 1, 4),
      chain("c2", "Find a book", "Visit the library", 0, 1),
    ],
    isError: false,
    isPending: false,
    isChainReady: (c: { steps: Array<{ completed: boolean }> }) =>
      c.steps.every((s) => s.completed),
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: React.PropsWithChildren<{ to: string }>) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/game", () => ({
  formatNaira: (amount: number) => `₦${amount}`,
}));

describe("MissionChips", () => {
  it("keeps the map overlay to one chain and explains the additional chains", () => {
    const { container } = render(<MissionChips />);
    expect(screen.getByText("Market errands")).toBeInTheDocument();
    expect(screen.getByText("Visit the market")).toBeVisible();
    expect(container.querySelector("details")).toBeNull();
    expect(screen.queryByText("Find a book")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View 1 other active mission" })).toHaveAttribute(
      "href",
      "/missions",
    );
  });
});
