import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ClinicFixtureSheet } from "@/components/game/ClinicFixtureSheet";
import type { VenueFixture } from "@/lib/location-venue-designs";

const seats: VenueFixture = {
  id: "clinic-seats",
  label: "Waiting seats",
  detail: "Visitor seating near reception.",
  kind: "seat",
  position: [0, 1],
};

it("lists the object's actions and shows the result of the one chosen", () => {
  render(
    <ClinicFixtureSheet open onOpenChange={vi.fn()} venueSlug="community-clinic" fixture={seats} />,
  );

  expect(screen.getByText("Visitor seating near reception.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Sit and wait/ }));
  expect(screen.getByRole("button", { name: /Sit and wait/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("status")).toHaveTextContent("You take a seat in the waiting area.");
});

it("says when an object has no actions yet", () => {
  render(
    <ClinicFixtureSheet
      open
      onOpenChange={vi.fn()}
      venueSlug="community-clinic"
      fixture={{ ...seats, id: "unknown-object" }}
    />,
  );

  expect(screen.getByText("Nothing to do here yet.")).toBeVisible();
});
