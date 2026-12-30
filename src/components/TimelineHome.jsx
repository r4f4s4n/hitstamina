import { pending } from '../timeline.js';
import { playbackLink } from '../youtube.js';

const descriptions = {
  legacy: 'Un viaje por todas las décadas.',
  hits: 'Los grandes éxitos que todos conocen.',
  generacion1966: 'Clásicos de toda una generación.',
};

export default function TimelineHome({ state, onSelect, onNext, onResume, blocked }) {
  const selected = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  return (
    <main className="shell wizard-shell home-step" id="main-content" tabIndex={-1}>
      <div className="wizard-heading">
        <span className="eyebrow">01 / 02 · MAZO</span>
        <h1 id="screen-heading" tabIndex={-1}>¿Qué escuchamos<span className="accent">?</span></h1>
        <p>Elige el repertorio de vuestra partida.</p>
      </div>
      <div className="wizard-decks wizard-scroll" role="group" aria-label="Mazos disponibles">
        {state.decks.map((deck) => {
          const left = pending(state, deck);
          const direct = left.filter((t) => playbackLink(t).direct).length;
          const active = selected.id === deck.id;
          return (
            <button key={deck.id} type="button" className={'deck wizard-deck ' + (active ? 'selected' : '')}
              aria-pressed={active} disabled={blocked} onClick={() => onSelect(deck.id)}>
              <span className={'deck-disc disc-' + deck.id.split('-')[0]} aria-hidden="true"><i /></span>
              <span className="deck-copy">
                <strong>{deck.name}</strong>
                <small className="deck-description">{descriptions[deck.id] || 'Vuestra colección personal.'}</small>
                <small>{left.length} de {deck.tracks.length} pendientes{direct !== left.length ? ' · ' + direct + ' directas' : ''}</small>
                <span className="deck-mini-bar" aria-hidden="true"><i style={{width: (left.length / Math.max(1, deck.tracks.length) * 100) + '%'}} /></span>
              </span>
              <span className="radio-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="wizard-actions">
        {state.match?.phase !== 'finished' && state.match && <button className="secondary wide" onClick={onResume}>Continuar partida guardada</button>}
        <button className="primary large wide" disabled={blocked} onClick={onNext}>Configurar equipos →</button>
      </div>
    </main>
  );
}
