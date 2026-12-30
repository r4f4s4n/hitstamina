export default function DisplayToggle({ largeText, onToggle }) {
  return (
    <button
      type="button"
      className="secondary display-toggle"
      aria-label="Aa Texto grande"
      aria-pressed={largeText}
      title={largeText ? 'Volver al texto normal' : 'Activar texto grande'}
      onClick={onToggle}
    >
      <span className="display-symbol" aria-hidden="true">
        Aa
      </span>{' '}
      <span className="display-label">Texto grande</span>
    </button>
  );
}
