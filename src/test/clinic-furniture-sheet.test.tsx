import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
import { ClinicFurnitureSheet } from "@/components/game/ClinicFurnitureSheet";
import { CLINIC_FIXTURE_ACTIONS, clinicFixtureFootprints } from "@/game/clinic-furniture";

describe("clinic furniture sheet", () => {
  it("lists the actions with their price and duration", () => {
    renderWithQuery(
      <ClinicFurnitureSheet
        fixtureId="clinic-consultation-1"
        label="Doctor's consultation room"
        accidentActive={false}
        onClose={() => {}}
      />,
    );
    for (const action of CLINIC_FIXTURE_ACTIONS["clinic-consultation-1"] ?? []) {
      expect(screen.getByText(action.label)).toBeInTheDocument();
      expect(screen.getByText(`${action.durationSeconds}s`, { exact: false })).toBeInTheDocument();
    }
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    renderWithQuery(
      <ClinicFurnitureSheet
        fixtureId="clinic-reception"
        label="Reception"
        accidentActive={false}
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

  it("disables actions the clinic does not offer yet and enables the live ones", () => {
    renderWithQuery(
      <ClinicFurnitureSheet
        fixtureId="clinic-reception"
        label="Reception desk"
        accidentActive={false}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /Book a medical checkup/ })).toBeDisabled();
    expect(screen.getAllByText("Not available yet").length).toBeGreaterThan(0);
  });

  it("shows the need effects of a live clinic action", () => {
    renderWithQuery(
      <ClinicFurnitureSheet
        fixtureId="clinic-consultation-1"
        label="Doctor's consultation room"
        accidentActive={false}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("+20 health")).toBeInTheDocument();
    expect(screen.getByText("−5 stress")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Have a full medical checkup/ })).toBeEnabled();
  });

  it("offers exactly the actions the server supports", () => {
    const live = Object.values(CLINIC_FIXTURE_ACTIONS)
      .flat()
      .filter((action) => action.effects)
      .map((action) => action.id)
      .sort();
    expect(live).toEqual(
      [
        "blood-pressure",
        "blood-test",
        "book-scan",
        "emergency-response",
        "full-checkup",
        "pregnancy-check",
        "rest-bed",
        "rest-observation",
        "sit-rest",
      ].sort(),
    );
  });
});
