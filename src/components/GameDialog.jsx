import { useId } from 'react';

// Native dialogs keep infrequent controls from changing the turn layout and
// provide focus restoration, keyboard containment and Escape dismissal.
export default function GameDialog({ dialogRef, title, children, onClose }) {
  const heading = useId();
  return (
    <dialog ref={dialogRef} className="game-dialog" aria-labelledby={heading} onClose={onClose}>
      <div className="game-dialog-heading">
        <h2 id={heading}>{title}</h2>
        <button type="button" className="secondary dialog-close" aria-label="Cerrar" onClick={() => dialogRef.current?.close()}>×</button>
      </div>
      {children}
    </dialog>
  );
}
