import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { PhoneWalletApp } from "@/components/game/phone/PhoneWalletApp";
import { TopUpSheet } from "@/components/game/TopUpSheet";

const documentRows = [
  {
    slug: "cac-certificate",
    title: "CAC certificate",
    office: "Civic court",
    office_slug: "civic-court",
    fee: 10000,
    issued: true,
    issued_at: "2026-12-20T10:00:00Z",
    open_now: true,
    open_hour: 8,
    close_hour: 17,
  },
  {
    slug: "c-of-o",
    title: "C of O",
    office: "Civic court",
    office_slug: "civic-court",
    fee: 50000,
    issued: false,
    issued_at: null,
    open_now: false,
    open_hour: 8,
    close_hour: 17,
  },
  {
    slug: "nin-slip",
    title: "NIN slip",
    office: "Post Office",
    office_slug: "post-office",
    fee: 2000,
    issued: false,
    issued_at: null,
    open_now: true,
    open_hour: 8,
    close_hour: 17,
  },
];

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
  rpc: {
    documentOverview: async () => documentRows,
    issueDocument: async () => ({ ok: true, title: "C of O" }),
  },
  useGameAction: (fn: (arg: unknown) => Promise<unknown>) => ({
    mutate: (arg: unknown) => void fn(arg),
    isPending: false,
  }),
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

it("lists the documents with their status and a Get button for each one not issued", async () => {
  renderApp();
  expect((await screen.findAllByText("CAC certificate")).length).toBe(2);
  expect(screen.getAllByRole("button", { name: "Get" })).toHaveLength(2);
  expect(screen.getByText("Civic court · ₦50,000")).toBeVisible();
  expect(screen.getByText("Transaction PIN")).toBeVisible();
});

it("shows when an office is closed and disables Get until it opens", async () => {
  renderApp();
  expect(await screen.findByText("Closed now · open Mon–Fri, 8:00–17:00")).toBeVisible();
  expect(screen.getByText("Open now")).toBeVisible();
  const buttons = screen.getAllByRole("button", { name: "Get" });
  expect(buttons[0]).toBeDisabled();
  expect(buttons[1]).toBeEnabled();
});

it("closes the phone and opens the shared top-up sheet", async () => {
  const onClosePhone = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PhoneWalletApp onClosePhone={onClosePhone} />
      <TopUpSheet />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /Top up/ }));
  expect(onClosePhone).toHaveBeenCalledTimes(1);
  const sheet = await screen.findByRole("dialog", { name: "Top up wallet" });
  expect(sheet).toBeVisible();
  expect(screen.getByText("+₦100,000")).toBeVisible();
  expect(screen.getAllByRole("button", { name: "₦1,000" })[0]).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Close top up" }));
  expect(screen.queryByRole("dialog", { name: "Top up wallet" })).toBeNull();
});

it("shows only money that came into cash in the wallet history", async () => {
  renderApp();
  fireEvent.click(await screen.findByRole("button", { name: /History/ }));
  expect(screen.getByText("Wallet history")).toBeVisible();
  expect(screen.getByText("No money has come into your cash yet.")).toBeVisible();
});
