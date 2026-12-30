import { useId } from 'react';

// Native modal dialog provides focus containment, Escape and restoration to
// the invoking control. The first action is always the safe cancellation.
export default function ConfirmDialog({
  dialogRef,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
}) {
  const heading = useId();
  const description = useId();
  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <h2 id={heading}>{title}</h2>
      <div id={description} className="confirm-copy">
        {children}
      </div>
      <div className="confirm-actions">
        <button type="button" className="secondary" onClick={() => dialogRef.current?.close()}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            dialogRef.current?.close();
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
