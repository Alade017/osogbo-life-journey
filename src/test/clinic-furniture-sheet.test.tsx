import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClinicFurnitureSheet } from "@/components/game/ClinicFurnitureSheet";
import { CLINIC_FIXTURE_ACTIONS, clinicFixtureFootprints } from "@/game/clinic-furniture";

describe("clinic furniture sheet", () => {
  it("lists the actions for a piece of furniture with their staff role", () => {
    render(
      <ClinicFurnitureSheet
        fixtureId="clinic-consultation-1"
        label="Doctor's consultation room"
        roomName="Consultation Room"
        onClose={() => {}}
      />,
    );
    for (const action of CLINIC_FIXTURE_ACTIONS["clinic-consultation-1"] ?? []) {
      expect(screen.getByText(action.label)).toBeInTheDocument();
      expect(screen.getAllByText(action.role).length).toBeGreaterThan(0);
    }
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(
      <ClinicFurnitureSheet
        fixtureId="clinic-reception"
        label="Reception"
        roomName="Reception"
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close furniture actions" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("gives every furnished fixture a tap target", () => {
    const footprints = clinicFixtureFootprints();
    for (const fixtureId of Object.keys(CLINIC_FIXTURE_ACTIONS)) {
      expect(footprints[fixtureId]).toBeDefined();
    }
  });
});
