import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkPillBar } from "@/components/game/WorkPillBar";

const myJobs = vi.hoisted(() => [{ job_id: "job-1", is_current: true }]);
const jobs = vi.hoisted(() => [{ id: "job-1", slug: "web_developer" }]);

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: string[] }) => ({
    data: options.queryKey[0] === "myJobs" ? myJobs : jobs,
  }),
}));

vi.mock("@/lib/game", () => ({
  q: {
    myJobs: () => ({ queryKey: ["myJobs"] }),
    jobs: () => ({ queryKey: ["jobs"] }),
  },
  rpc: { performJob: vi.fn() },
  formatNaira: (value: number) => String(value),
  useGameAction: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe("WorkPillBar", () => {
  it("enables the shift pill only at the job's station", () => {
    render(<WorkPillBar stationId="worktable" />);
    expect(screen.getByRole("button", { name: "Start shift" })).toBeEnabled();
  });

  it("disables the shift pill away from the station and says where to go", () => {
    render(<WorkPillBar stationId="repair" />);
    expect(screen.getByRole("button", { name: "Start shift" })).toBeDisabled();
    expect(screen.getByText("Walk to your station")).toBeInTheDocument();
  });

  it("disables the shift pill before any station is reached", () => {
    render(<WorkPillBar stationId={null} />);
    expect(screen.getByRole("button", { name: "Start shift" })).toBeDisabled();
  });
});
