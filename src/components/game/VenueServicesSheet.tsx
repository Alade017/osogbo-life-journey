import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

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
        <Dialog.Content className="destination-sheet venue-services-sheet">
          <Dialog.Title className="font-bold">{title}</Dialog.Title>
          <Dialog.Description className="text-xs text-muted-foreground">
            Activities and services here
          </Dialog.Description>
          <div className="destination-body space-y-4 pt-3">{children}</div>
          <div className="flex justify-end pt-4">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" size="sm">
                Cancel
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
