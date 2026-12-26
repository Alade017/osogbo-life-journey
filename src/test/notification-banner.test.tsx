import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { NotificationBanner } from "@/components/game/NotificationBanner";

let rows: Array<Record<string, unknown>> = [];

vi.mock("@/lib/game", () => ({
  q: {
    notifications: () => ({
      queryKey: ["notifications"],
      queryFn: async () => rows,
    }),
  },
}));

afterEach(() => {
  cleanup();
  rows = [];
});

const note = (id: string, title: string, kind = "work_reminder") => ({
  id,
  kind,
  title,
  body: `${title} body`,
  read_at: null,
  created_at: "2026-12-13T10:00:00Z",
});

function renderBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <NotificationBanner />
    </QueryClientProvider>,
  );
  return { client, view };
}

it("does not show notifications that were already there when the game loaded", async () => {
  rows = [note("1", "Old shift")];
  const { client } = renderBanner();
  await waitFor(() => expect(client.getQueryData(["notifications"])).toBeDefined());
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByText("Old shift")).toBeNull();
});

it("shows a new notification at the top and dismisses it", async () => {
  rows = [note("1", "Old shift")];
  const { client } = renderBanner();
  await waitFor(() => expect(client.getQueryData(["notifications"])).toBeDefined());

  rows = [note("2", "Fridge needed", "fridge_reminder"), note("1", "Old shift")];
  await act(async () => {
    await client.invalidateQueries({ queryKey: ["notifications"] });
  });

  expect(await screen.findByText("Fridge needed")).toBeVisible();
  expect(screen.getByText("Fridge needed body")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
  expect(screen.queryByText("Fridge needed")).toBeNull();
});
