import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CityNeedsDock } from "@/components/game/CityNeedsDock";

const queryData = vi.hoisted(() => ({ character: null as { thirst: number } | null }));
vi.mock("@tanstack/react-query", () => ({
  queryOptions: (options: object) => options,
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data: queryKey[0] === "character" ? queryData.character : null,
  }),
}));
vi.mock("@/lib/game", () => ({
  q: {
    character: () => ({ queryKey: ["character"] }),
    equipment: () => ({ queryKey: ["equipment"] }),
  },
}));
vi.mock("@/components/game/Avatar", () => ({ Avatar: () => <span>Avatar</span> }));
vi.mock("@/components/game/GameTimeProvider", () => ({
  useGameTime: () => ({
    simulation: {
      needs: { hunger: 45, energy: 78, hygiene: 82, bladder: 60, fun: 70, social: 20 },
    },
  }),
}));

describe("character needs", () => {
  it("shows accessible live need meters directly on the page", () => {
    const { container } = render(<CityNeedsDock />);
    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByRole("region", { name: "Character needs including thirst" })).toBeVisible();
    const compactItems = container.querySelectorAll(".city-needs-mini-item");
    expect(compactItems).toHaveLength(6);
    compactItems.forEach((item) => {
      expect(item.querySelector("svg")).not.toBeNull();
      expect(item).toHaveAttribute("title");
      expect(item.textContent).toBe("");
      expect(item.querySelector(".city-needs-mini i")).not.toBeNull();
    });
    container.querySelectorAll(".city-needs-label").forEach((label) => {
      expect(label.querySelector("svg")).not.toBeNull();
      expect(label.textContent).toBe("");
    });
    expect(screen.getByRole("meter", { name: "Hunger" })).toHaveAttribute("aria-valuenow", "45");
    expect(screen.getByRole("meter", { name: "Social" })).toHaveAttribute("aria-valuenow", "20");
  });

  it("shows the thirst icon and saved satisfaction without a visible name", () => {
    queryData.character = { thirst: 30 };
    try {
      const { container } = render(<CityNeedsDock />);
      const thirst = container.querySelector('.city-needs-mini-item[title="Thirst satisfaction"]');
      expect(thirst?.querySelector("svg")).not.toBeNull();
      expect(thirst?.textContent).toBe("");
      expect(thirst?.querySelector("i")).toHaveStyle({ width: "70%" });
      expect(screen.getByRole("meter", { name: "Thirst satisfaction" })).toHaveAttribute(
        "aria-valuenow",
        "70",
      );
    } finally {
      queryData.character = null;
    }
  });
});
