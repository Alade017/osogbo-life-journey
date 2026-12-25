import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { fixtureViewActions, type FixtureViewAction } from "@/lib/venue-fixture-actions";
import type { VenueFixture } from "@/lib/location-venue-designs";

/** Bottom sheet opened by tapping a useful clinic object: its details and the actions it offers. */
export function ClinicFixtureSheet({
  open,
  onOpenChange,
  venueSlug,
  fixture,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  venueSlug: string;
  fixture: VenueFixture | null;
}) {
  const [resultText, setResultText] = useState("");
  const fixtureId = fixture?.id;

  useEffect(() => {
    setResultText("");
  }, [fixtureId, open]);

  const actions: readonly FixtureViewAction[] = fixture
    ? fixtureViewActions(venueSlug, fixture.id)
    : [];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content
          className="destination-sheet venue-activities-sheet"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{fixture?.label ?? "Object"}</Dialog.Title>
          <Dialog.Close className="destination-sheet-close" aria-label="Close">
            ×
          </Dialog.Close>
          <div className="destination-body">
            <header>
              <h3>{fixture?.label}</h3>
              <p>{fixture?.detail}</p>
            </header>
            {actions.length > 0 ? (
              <ul className="grid gap-2">
                {actions.map((action) => (
                  <li key={action.id}>
                    <button
                      type="button"
                      className="w-full rounded-full border border-edge bg-card px-4 py-3 text-left text-sm"
                      onClick={() => setResultText(action.text)}
                    >
                      {action.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing to do here yet.</p>
            )}
            {resultText && (
              <p role="status" className="text-sm">
                {resultText}
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
