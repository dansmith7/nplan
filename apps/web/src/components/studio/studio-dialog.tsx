import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  className: string;
  overlayClassName: string;
  title?: string;
  described?: boolean;
  canClose?: boolean;
  restoreFocus?: () => void;
  onClose: () => void;
};

export function StudioDialog({
  children,
  className,
  overlayClassName,
  title,
  described = false,
  canClose = true,
  restoreFocus,
  onClose,
}: Props) {
  const [open, setOpen] = useState(true);
  // Capture the trigger before mounting, when an autoFocus input can claim focus.
  const [trigger] = useState(() => {
    if (typeof document === "undefined") return null;
    return document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && canClose) setOpen(false);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={`nplan-scrim ${overlayClassName}`} />
        <Dialog.Content
          className={`nplan-dialog-surface ${className}`}
          {...(described ? {} : { "aria-describedby": undefined })}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (restoreFocus) restoreFocus();
            else trigger?.focus({ preventScroll: true });
            // The parent can clear its draft after Radix has finished the exit.
            if (!open) onClose();
          }}
        >
          {title && <Dialog.Title className="sr-only">{title}</Dialog.Title>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
