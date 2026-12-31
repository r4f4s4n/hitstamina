import { useState } from 'react';
import { MODES, resolveCard } from '../../timeline.js';
import { teamLabel } from '../../teamNames.js';
import { knowledgePlayers } from './roundOptions.js';

export default function Knowledge({ match, track, update, blocked }) {
  const [answers, setAnswers] = useState({});
  const people = knowledgePlayers(match);
  return (
    <section className="panel reveal-panel">
      <div className="game-answer">
        <div className="game-answer-year">
          <div className="answer-year">{track.year}</div>
          <small>{track.yearStatus === 'editorial' ? 'AÑO DE REFERENCIA' : 'AÑO DE LA CANCIÓN'}</small>
        </div>
        <div className="game-answer-copy">
          <span className="eyebrow">LA RESPUESTA</span>
          <h2 id="screen-heading" tabIndex={-1}>{track.title}</h2>
          <p>{track.artist}</p>
        </div>
      </div>
      {people.length > 0 && (
        <div className="knowledge">
          <p>Confirma los aciertos anteriores a la revelación.</p>
          {people.map((p) => (
            <fieldset key={p.id}>
              <legend>
                {teamLabel(p.name)} · {MODES[p.mode]}
              </legend>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={!!answers[p.id]?.identity}
                  onChange={(e) =>
                    setAnswers((a) => ({
                      ...a,
                      [p.id]: { ...a[p.id], identity: e.target.checked },
                    }))
                  }
                />{' '}
                Artista y título acertados
              </label>
              {p.mode === 'expert' && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={!!answers[p.id]?.year}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, [p.id]: { ...a[p.id], year: e.target.checked } }))
                    }
                  />{' '}
                  Año exacto acertado
                </label>
              )}
            </fieldset>
          ))}
        </div>
      )}
      <button
        className="primary large wide"
        disabled={blocked}
        onClick={() => update((s) => resolveCard(s, answers))}
      >
        Comprobar colocación
      </button>
    </section>
  );
}
