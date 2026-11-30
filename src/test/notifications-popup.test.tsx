import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NotificationsPopup } from "@/components/game/NotificationsPopup";
import {
  closeNotificationsPopup,
  openNotificationsPopup,
} from "@/components/game/notifications-popup-store";

const mocks = vi.hoisted(() => ({
  notifications: [] as Array<{
    id: string;
    kind: string;
    title: string;
    body: string | null;
    read_at: string | null;
    created_at: string;
  }>,
  markRead: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.notifications }),
}));
vi.mock("@/lib/game", () => ({
  q: { notifications: () => ({}) },
  rpc: { markRead: vi.fn() },
  useGameAction: () => ({ mutate: mocks.markRead, isPending: false }),
}));

beforeEach(() => {
  mocks.notifications = [
    {
      id: "n1",
      kind: "job_waiting",
      title: "Job waiting",
      body: "A courier job is ready.",
      read_at: null,
      created_at: "2026-11-30T06:00:00Z",
    },
  ];
  mocks.markRead.mockClear();
});
afterEach(() => {
  act(() => closeNotificationsPopup());
  cleanup();
});

it("floats over the screen as a popup with a cancel button and the mark-all action", () => {
  render(<NotificationsPopup />);
  expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();

  act(() => openNotificationsPopup(null));
  expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
  expect(screen.getByText("Job waiting")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Close notifications" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
  expect(mocks.markRead).toHaveBeenCalledTimes(1);
});

it("closes from the cancel button, the empty space outside the popup, and Escape", () => {
  render(<NotificationsPopup />);

  act(() => openNotificationsPopup(null));
  fireEvent.click(screen.getByRole("button", { name: "Close notifications" }));
  expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();

  act(() => openNotificationsPopup(null));
  fireEvent.click(screen.getByRole("button", { name: "Dismiss notifications" }));
  expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();

  act(() => openNotificationsPopup(null));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Notifications" })).not.toBeInTheDocument();
});

it("shows the empty state when there are no notifications", () => {
  mocks.notifications = [];
  render(<NotificationsPopup />);
  act(() => openNotificationsPopup(null));
  expect(screen.getByText("No notifications yet.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
});
