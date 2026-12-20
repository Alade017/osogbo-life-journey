import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VenueServicesSheet } from "@/components/game/VenueServicesSheet";

describe("VenueServicesSheet", () => {
  it("shows the venue's services in a sheet with a title", () => {
    render(
      <VenueServicesSheet open onOpenChange={() => {}} title="Riverside Food Court">
        <p>Eat at the counter</p>
      </VenueServicesSheet>,
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Riverside Food Court")).toBeTruthy();
    expect(screen.getByText("Eat at the counter")).toBeTruthy();
  });

  it("closes when Cancel is pressed", () => {
    const onOpenChange = vi.fn();
    render(
      <VenueServicesSheet open onOpenChange={onOpenChange} title="Court">
        <p>Case form</p>
      </VenueServicesSheet>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders nothing while closed", () => {
    render(
      <VenueServicesSheet open={false} onOpenChange={() => {}} title="Court">
        <p>Hidden</p>
      </VenueServicesSheet>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
