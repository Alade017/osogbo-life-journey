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
  const [chosenId, setChosenId] = useState<string | null>(null);
  const fixtureId = fixture?.id;

  // A new object, or a reopened sheet, starts with no action chosen.
  useEffect(() => {
    setChosenId(null);
  }, [fixtureId, open]);

  const actions: readonly FixtureViewAction[] = fixture
    ? fixtureViewActions(venueSlug, fixture.id)
    : [];
  const chosen = actions.find((action) => action.id === chosenId) ?? null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content
          className="destination-sheet venue-activities-sheet clinic-fixture-sheet"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{fixture?.label ?? "Object"}</Dialog.Title>
          <Dialog.Close className="destination-sheet-close" aria-label="Close">
            ×
          </Dialog.Close>
          <div className="destination-body">
            <header className="clinic-fixture-head">
              <h3>{fixture?.label}</h3>
              <p>{fixture?.detail}</p>
            </header>
            {actions.length > 0 ? (
              <ul className="clinic-fixture-grid" aria-label="Actions">
                {actions.map((action) => (
                  <li key={action.id}>
                    <button
                      type="button"
                      className="clinic-fixture-card"
                      aria-pressed={chosenId === action.id}
                      onClick={() => setChosenId(action.id)}
                    >
                      <span className="clinic-fixture-card-icon" aria-hidden="true">
                        {action.icon ?? "•"}
                      </span>
                      <span className="clinic-fixture-card-title">{action.label}</span>
                      <span className="clinic-fixture-card-hint">Tap to see</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="clinic-fixture-empty">Nothing to do here yet.</p>
            )}
            {chosen && (
              <p role="status" className="clinic-fixture-result">
                {chosen.text}
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
