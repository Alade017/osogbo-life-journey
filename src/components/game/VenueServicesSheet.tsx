import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import "./scene-sheet.css";

/**
 * The venue's activities and services, shown in a bottom sheet when the player enters the
 * venue. Cancel closes it; the Activities button in the scene reopens it.
 */
export function VenueServicesSheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content className="scene-sheet venue-services-sheet">
          <header className="scene-sheet-heading">
            <div className="scene-sheet-title">
              <Dialog.Title asChild>
                <h2>{title}</h2>
              </Dialog.Title>
              <Dialog.Description asChild>
                <p>Activities and services here</p>
              </Dialog.Description>
            </div>
            <Dialog.Close className="scene-sheet-close" aria-label="Close activities">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </header>
          <div className="scene-sheet-body">
            <div className="space-y-4">{children}</div>
            <div className="flex justify-end pt-4">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" size="sm">
                  Cancel
                </Button>
              </Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
