import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MyEstateApp } from "@/components/game/phone/MyEstateApp";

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

  expect(
    screen.getByText(
      "Your property hub. Choose an area to manage your living situation, assets or trades.",
    ),
  ).toBeVisible();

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
