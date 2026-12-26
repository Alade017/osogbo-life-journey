import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

/** Bottom sheet for a tapped clinic object: its title, detail and the actions it offers. */
export function ClinicObjectSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content className="destination-sheet clinic-object-sheet">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Dialog.Description className="sr-only">{description ?? title}</Dialog.Description>
          <Dialog.Close className="destination-sheet-close" aria-label="Close">
            ×
          </Dialog.Close>
          <div className="clinic-object-body">
            <header className="clinic-object-head">
              <h3>{title}</h3>
              {description && <p>{description}</p>}
            </header>
            {children && <div className="clinic-object-actions">{children}</div>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
