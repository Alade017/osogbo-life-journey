import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LoginLocationCard } from "@/components/game/LoginLocationCard";

describe("LoginLocationCard", () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => cleanup());

  it("shows where the player is, once per session", () => {
    const { unmount } = render(<LoginLocationCard locationName="Elegance Tech Hub" />);
    expect(screen.getByText("Elegance Tech Hub")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("status", { name: "Where your player is" })).toBeNull();
    unmount();
    render(<LoginLocationCard locationName="Elegance Tech Hub" />);
    expect(screen.queryByText("Elegance Tech Hub")).toBeNull();
  });

  it("shows nothing without a location", () => {
    render(<LoginLocationCard locationName={undefined} />);
    expect(screen.queryByRole("status", { name: "Where your player is" })).toBeNull();
  });
});
