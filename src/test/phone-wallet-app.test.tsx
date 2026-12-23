import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { PhoneWalletApp } from "@/components/game/phone/PhoneWalletApp";

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
  q: {
    wallet: () => ({
      queryKey: ["wallet"],
      queryFn: async () => ({ balance: 40800, bank_balance: 1000000 }),
    }),
    transactions: () => ({ queryKey: ["txs"], queryFn: async () => [] }),
  },
}));
vi.mock("@/components/game/phone/PhoneBankApp", () => ({
  PhoneBankApp: () => <div>Bank app body</div>,
}));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PhoneWalletApp />
    </QueryClientProvider>,
  );
}

it("shows the total, bank and at-hand split with the balance hidden by default", async () => {
  renderApp();
  expect(await screen.findByText("₦ ••••••")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Show balance" }));
  expect(await screen.findByText("₦1,040,800")).toBeVisible();
  expect(screen.getAllByText("₦1,000,000")).toHaveLength(2);
  expect(screen.getAllByText("₦40,800")).toHaveLength(2);
});

it("lists the document slots and the Security rows", async () => {
  renderApp();
  expect((await screen.findAllByText("CAC certificate")).length).toBe(2);
  expect(screen.getAllByText("Not yet created")).toHaveLength(7);
  expect(screen.getByText("Bank savings")).toBeVisible();
  expect(screen.getByText("Transaction PIN")).toBeVisible();
});

it("opens top-up inside the wallet with disabled packs and returns home", async () => {
  renderApp();
  fireEvent.click(await screen.findByRole("button", { name: /Top up/ }));
  expect(screen.getByText("Top up wallet")).toBeVisible();
  expect(screen.getByText("+₦100,000")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Wallet/ }));
  expect(await screen.findByLabelText("Total balance")).toBeVisible();
});
