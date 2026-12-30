import RoundLength from './RoundLength.jsx';
import Icon from './Icon.jsx';
import { deckProgress } from '../game.js';

export default function CompletedGame({
  state,
  game,
  activeDeck,
  counts,
  roundLength,
  setRoundLength,
  onStart,
  onLibrary,
}) {
  const remaining = deckProgress(state, activeDeck).remaining;
  return (
    <section className="panel complete">
      <span className="eyebrow">FIN DE PARTIDA</span>
      <div className="big-score">
        {counts.correct}
        <span>/{game.order.length}</span>
      </div>
      <h1 id="screen-heading" tabIndex={-1}>
        {remaining ? '¡Partida finalizada!' : '¡Mazo completado!'}
      </h1>
      <p>
        {counts.incorrect} falladas · {counts.skipped} saltadas · {game.order.length} rondas.
      </p>
      <div className="complete-next">
        <strong>{activeDeck.name}</strong>
        <p>{remaining} canciones pendientes. Las pistas utilizadas quedan guardadas.</p>
        {remaining > 0 && (
          <>
            <RoundLength value={roundLength} onChange={setRoundLength} remaining={remaining} />
            <button className="primary large" onClick={() => onStart(activeDeck)}>
              Otra partida <Icon name="next" />
            </button>
          </>
        )}
        <button className="secondary large" onClick={() => onLibrary()}>
          Revisar mazos e historial
        </button>
      </div>
    </section>
  );
}
