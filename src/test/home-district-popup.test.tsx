import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { HomeDistrictPopup } from "@/components/game/housing/HomeDistrictPopup";

const districts = [
  { slug: "city-centre", name: "Olaiya Junction", sortOrder: 1 },
  { slug: "riverside", name: "Riverside (Osun Grove Axis)", sortOrder: 9 },
];

function renderPopup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HomeDistrictPopup />
    </QueryClientProvider>,
  );
}

describe("home district popup", () => {
  beforeEach(() => rpc.mockReset());
  afterEach(() => cleanup());

  it("asks a player with no district to choose one and saves the choice", async () => {
    rpc.mockImplementation(async (name: string) => {
      if (name === "home_district_state")
        return { data: { chosenSlug: null, districts }, error: null };
      return { data: { chosenSlug: "riverside", movedHome: false }, error: null };
    });
    renderPopup();
    expect(await screen.findByText("Where would you like to live?")).toBeTruthy();
    const confirm = screen.getByRole("button", {
      name: "Choose this district",
    }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Riverside (Osun Grove Axis)" }));
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("choose_home_district", { p_slug: "riverside" }),
    );
  });

  it("stays hidden once the player has a district", async () => {
    rpc.mockResolvedValue({ data: { chosenSlug: "city-centre", districts }, error: null });
    renderPopup();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("home_district_state"));
    expect(screen.queryByText("Where would you like to live?")).toBeNull();
  });
});
