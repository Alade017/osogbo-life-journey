import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OkeBaaleHqVenue } from "@/components/game/OkeBaaleHqVenue";
import { readCivicProject } from "@/game/oke-baale-hq";
import { configure } from "@testing-library/react";
configure({ asyncUtilTimeout: 8000 });
// Reduced-motion walks glide along their path, so these tests need more than the default 5s.
vi.setConfig({ testTimeout: 20000 });

vi.mock("@tanstack/react-query", () => ({
  useQuery: (query: string) => ({
    data: query === "character" ? { id: "hq-player", name: "Tola", gender: "female" } : [],
  }),
}));
vi.mock("@/lib/game", () => ({
  q: { character: () => "character", equipment: () => "equipment" },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: (props: { to: string; children: React.ReactNode }) => (
    <a href={props.to}>{props.children}</a>
  ),
}));
vi.mock("@/components/3d/WorldCanvas", () => ({ WorldCanvas: () => null }));

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("completes a registry task and records a council vote for the current session", async () => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  sessionStorage.clear();
  try {
    render(<OkeBaaleHqVenue />);
    click("Enter service hall");
    await screen.findByText("Ground floor · Civic registry");
    fireEvent.click(screen.getByText("Find a destination"));
    fireEvent.click(screen.getByText("Municipal practice tasks"));
    click("Registry clerk");
    click("Business and stall permits");
    await screen.findByText("Next stop · Archives");
    click("Check sample stall application");
    expect(screen.getByText(/Intake check complete/)).toBeInTheDocument();
    click("Archives");
    await screen.findByText("Registry clerk practice complete.");

    click("Go to council chamber");
    await screen.findByText("First floor · Council chamber");
    click("Public hearing");
    await screen.findByRole("button", { name: "Park upkeep · Freedom Park" });
    click("Park upkeep · Freedom Park");
    expect(readCivicProject("hq-player")?.id).toBe("park-upkeep");
    expect(readCivicProject("other-player")).toBeUndefined();

    click("Go to service hall");
    await screen.findByText("Ground floor · Civic registry");
    click("Return to forecourt");
    await screen.findByText("Forecourt");
  } finally {
    window.matchMedia = originalMatchMedia;
    sessionStorage.clear();
  }
});
