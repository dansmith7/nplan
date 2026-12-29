import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { StudioDialog } from "./studio-dialog";
import { Trash2, X } from "lucide-react";
import "./planner-forms.css";

type ModalProps = React.PropsWithChildren<{
  title: string;
  caption?: string;
  canClose?: boolean;
  restoreFocus?: () => void;
  className?: string;
  onClose: () => void;
}>;

export function PlannerModal({
  title, caption, className = "", onClose, children, canClose = true, restoreFocus,
}: ModalProps) {
  return (
    <StudioDialog className={`planner-modal ${className}`} overlayClassName="modal-backdrop"
      canClose={canClose} onClose={onClose} restoreFocus={restoreFocus}>
      <header className="modal-top">
        <div>
          {caption && <p>{caption}</p>}
          <Dialog.Title>{title}</Dialog.Title>
        </div>
        <Dialog.Close type="button" disabled={!canClose} aria-label="Закрыть"><X size={19} /></Dialog.Close>
      </header>
      {children}
    </StudioDialog>
  );
}

export function DeleteAction({ question, disabled, onDelete }: {
  question: string;
  disabled: boolean;
  onDelete: () => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button className="delete-button" type="button" disabled={disabled} onClick={() => setOpen(true)}>
        <Trash2 size={16} /> Удалить
      </button>
      {open && (
        <PlannerModal title={question} className="planner-confirm" onClose={() => setOpen(false)}>
          <div className="modal-footer">
            <button type="button" className="save-task" onClick={() => setOpen(false)}>Отмена</button>
            <button type="button" className="complete-modal" disabled={disabled} onClick={() => {
              setOpen(false);
              void onDelete();
            }}>Удалить</button>
          </div>
        </PlannerModal>
      )}
    </>
  );
}
