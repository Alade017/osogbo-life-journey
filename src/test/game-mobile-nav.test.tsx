import type { MouseEvent, ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    onClick,
    ...props
  }: {
    to: string;
    children: ReactNode;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    [key: string]: unknown;
  }) => {
    const { activeProps: _activeProps, search: _search, ...anchorProps } = props;
    return (
      <a
        href={to}
        onClick={(event) => {
          event.preventDefault();
          onClick?.(event);
        }}
        {...anchorProps}
      >
        {children}
      </a>
    );
  },
}));

import { GameMobileNav } from "@/components/game/GameMobileNav";

it.each([["Home", "/home"], ["Activities", "/activities"]])(
  "%s keeps its full-page route and closes the phone",
  (label, route) => {
    const closePhone = vi.fn();
    render(<GameMobileNav hidden={false} onNavigate={closePhone} />);
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", route);

    fireEvent.click(link);

    expect(closePhone).toHaveBeenCalledOnce();
  },
);

it.each([["Map", "/map"]])(
  "%s links directly without issuing a separate phone-close navigation",
  (label, route) => {
    const closePhone = vi.fn();
    render(<GameMobileNav onNavigate={closePhone} />);
    const link = screen.getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", route);
    fireEvent.click(link);
    expect(closePhone).not.toHaveBeenCalled();
  },
);

it("shows Activities in the bottom navigation instead of Jobs and Career", () => {
  render(<GameMobileNav onNavigate={vi.fn()} />);
  expect(screen.queryByRole("link", { name: "Career Life" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Map" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Activities" })).toHaveAttribute("href", "/activities");
});

it("keeps the phone launcher in the same navigation landmark", () => {
  render(
    <GameMobileNav onNavigate={vi.fn()}>
      <button>Phone</button>
    </GameMobileNav>,
  );
  expect(screen.getByRole("navigation", { name: "Game navigation" })).toContainElement(
    screen.getByRole("button", { name: "Phone" }),
  );
  expect(screen.getAllByRole("link")).toHaveLength(3);
});

it("removes the background dock from keyboard navigation while its modal copy is active", () => {
  const { container } = render(<GameMobileNav hidden onNavigate={vi.fn()} />);
  expect(container.querySelector("nav")).toHaveAttribute("inert");
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

it("does not expose Inventory in the bottom navigation", () => {
  render(<GameMobileNav onNavigate={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Open inventory" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("link")).toHaveLength(3);
});
