import { act, fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ActiveGoalSummary } from "@/components/game/ActiveGoalSummary";

type Step = {
  id: string;
  position: number;
  title: string;
  metric: string;
  target: number;
  progress: number;
  completed: boolean;
};
type Chain = {
  id: string;
  title: string;
  description: string;
  rewardMoney: number;
  rewardXp: number;
  claimed: boolean;
  steps: Step[];
};

const state = vi.hoisted(() => ({
  chains: [] as Chain[],
  data: undefined as Chain[] | undefined,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => {
    const chains = state.chains;
    const current = (() => {
      for (const chain of chains) {
        if (chain.claimed) continue;
        return { chain, step: chain.steps.find((s) => !s.completed) ?? null };
      }
      return null;
    })();
    return {
      data: state.data,
      chains,
      current,
      isError: state.isError,
      isFetching: state.isFetching,
      refetch: state.refetch,
    };
  },
}));
vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: React.PropsWithChildren<{ to: string }>) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const chain = (overrides: Partial<Chain> = {}): Chain => ({
  id: "c1",
  title: "Earning Your Keep",
  description: "Build a steady income from honest work.",
  rewardMoney: 2000,
  rewardXp: 40,
  claimed: false,
  steps: [
    {
      id: "s1",
      position: 1,
      title: "Complete 3 jobs",
      metric: "jobs_completed",
      target: 3,
      progress: 3,
      completed: true,
    },
    {
      id: "s2",
      position: 2,
      title: "Earn ₦10,000 from work",
      metric: "income_earned",
      target: 10000,
      progress: 3500,
      completed: false,
    },
  ],
  ...overrides,
});

beforeEach(() => {
  state.chains = [chain()];
  state.data = state.chains;
  state.isError = false;
  state.isFetching = false;
  state.refetch.mockReset();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});
afterEach(() => cleanup());

it("shows the current step, its meter, the reward and a link to Missions", () => {
  render(<ActiveGoalSummary />);
  expect(screen.getByText("Earning Your Keep")).toBeVisible();
  expect(screen.getByText("Earn ₦10,000 from work")).toBeVisible();
  expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "3500");
  expect(screen.getByText(/₦3,500 \/ ₦10,000/)).toHaveTextContent("₦2,000 · 40 XP");
  expect(screen.getByRole("link", { name: "View missions" })).toHaveAttribute("href", "/missions");
});

it("says a chain is ready to claim once every step is done", () => {
  state.chains = [
    chain({
      steps: [
        {
          id: "s1",
          position: 1,
          title: "Complete 3 jobs",
          metric: "jobs_completed",
          target: 3,
          progress: 3,
          completed: true,
        },
        {
          id: "s2",
          position: 2,
          title: "Earn ₦10,000 from work",
          metric: "income_earned",
          target: 10000,
          progress: 10000,
          completed: true,
        },
      ],
    }),
  ];
  render(<ActiveGoalSummary />);
  expect(screen.getByText("Ready to claim in Missions")).toBeVisible();
});

it("says all missions are claimed when no chain is left", () => {
  state.chains = [chain({ claimed: true })];
  render(<ActiveGoalSummary />);
  expect(screen.getByText(/All missions claimed/)).toBeVisible();
});

it("says there are no missions when the list is empty", () => {
  state.chains = [];
  state.data = [];
  render(<ActiveGoalSummary />);
  expect(screen.getByText("No missions available yet.")).toBeVisible();
});

it("keeps cached progress on a refresh error and explains offline state", async () => {
  const { rerender } = render(<ActiveGoalSummary />);
  state.isError = true;
  rerender(<ActiveGoalSummary />);
  expect(screen.getByRole("alert")).toHaveTextContent("Could not refresh");
  expect(screen.getByRole("meter")).toBeVisible();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
  await act(async () => {
    fireEvent(window, new Event("offline"));
  });
  expect(screen.getByText(/showing last confirmed/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
});

it("shows loading without inventing progress, and an error without a meter", () => {
  state.data = undefined;
  state.chains = [];
  const { rerender } = render(<ActiveGoalSummary />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading your goal");
  state.isError = true;
  rerender(<ActiveGoalSummary />);
  expect(screen.getByRole("alert")).toBeVisible();
  expect(screen.queryByRole("meter")).toBeNull();
});
