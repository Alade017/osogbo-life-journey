import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
import { MyEstateApp } from "@/components/game/phone/MyEstateApp";

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey?: unknown[] }) => {
    const key = options.queryKey?.[0];
    if (key === "character") {
      return { data: { id: "char-1" }, isPending: false, isError: false };
    }
    if (key === "canonicalHousingHome") {
      return {
        data: { name: "My owned home", tenure: "owned" },
        isPending: false,
        isError: false,
      };
    }
    if (key === "ownedHouses") {
      return { data: [], isPending: false, isError: false };
    }
    return {
      data: { myCompanies: [], myCompanyInvestments: [] },
      isPending: false,
      isError: false,
    };
  },
}));
vi.mock("@/lib/game", () => ({
  q: {
    character: () => ({ queryKey: ["character"] }),
    businessMarket: () => ({ queryKey: ["business-market"] }),
  },
}));
vi.mock("@/lib/canonical-home", () => ({
  normalizeCanonicalHome: (value: unknown) => value,
}));
vi.mock("@/lib/living-cost-service", () => ({
  canonicalHomeOptions: (characterId?: string) => ({
    queryKey: ["canonicalHousingHome", characterId],
  }),
}));
vi.mock("@/lib/property-assets", () => ({
  loadOwnedHouses: vi.fn(),
}));

vi.mock("@/components/game/phone/NestaApp", () => ({
  NestaApp: ({ onOpenApp }: { onOpenApp: (app: string) => void }) => (
    <div>
      <p>Home section fixture</p>
      <button type="button" onClick={() => onOpenApp("Find homes")}>
        Browse homes
      </button>
    </div>
  ),
}));
vi.mock("@/routes/_authenticated/_game/property", () => ({
  PropertyAssetsContent: () => <p>Assets section fixture</p>,
}));
vi.mock("@/components/game/phone/PropertyExchangeApp", () => ({
  default: () => <p>Exchange section fixture</p>,
}));

it("switches between My Estate sections and keeps official home acquisition separate", async () => {
  const onOpenApp = vi.fn();
  render(<MyEstateApp onOpenApp={onOpenApp} />);

  expect(screen.getByRole("heading", { name: "Your property hub." })).toBeVisible();
  expect(
    screen.getByText("Choose an area to manage your living situation, assets or trades."),
  ).toBeVisible();
  expect(screen.getByText("My owned home")).toBeVisible();
  expect(screen.getByText("Owned home")).toBeVisible();

  const navigation = screen.getByRole("navigation", { name: "My Estate sections" });
  fireEvent.click(within(navigation).getByRole("button", { name: /My Home/ }));
  expect(await screen.findByText("Home section fixture")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Browse homes" }));
  expect(onOpenApp).toHaveBeenCalledWith("Real Estate");

  fireEvent.click(within(navigation).getByRole("button", { name: /My Assets/ }));
  expect(await screen.findByText("Assets section fixture")).toBeVisible();

  fireEvent.click(within(navigation).getByRole("button", { name: "Exchange" }));
  expect(await screen.findByText("Exchange section fixture")).toBeVisible();
});

it("uses the phone container width for My Estate responsive navigation and cards", () => {
  const styles = readFileSync(
    resolve(process.cwd(), "src/components/game/phone/my-estate-app.css"),
    "utf8",
  );

  expect(styles).toContain("container-type: inline-size;");
  expect(styles).toContain("container-name: my-estate;");
  expect(styles).toContain("@container my-estate (max-width: 420px)");
  expect(styles).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
  expect(styles).toContain(".my-estate-residence-copy strong");
});
