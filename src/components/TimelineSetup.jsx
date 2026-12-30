import { useRef, useState } from 'react';
import { pending, MODES } from '../timeline.js';
import { playbackLink } from '../youtube.js';
import { PLAYER_COLORS, playerColor, playerTheme, assignPlayerColors } from '../playerColors.js';

function ColorPicker({ value, onChange, unavailable = [], label }) {
  const ref = useRef(null);
  const selected = playerColor(value);
  return (
    <details ref={ref} className="color-picker" style={playerTheme(value)}>
      <summary>
        <span className="color-sample" aria-hidden="true" />
        <span>{selected.label}</span>
        <small>Cambiar color</small>
        <span className="color-context">{label}</span>
        <span className="color-caret" aria-hidden="true">⌄</span>
      </summary>
      <div className="color-grid" role="group" aria-label={label}>
        {PLAYER_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="color-option"
            style={playerTheme(c.id)}
            aria-pressed={value === c.id}
            disabled={unavailable.includes(c.id)}
            onClick={() => {
              onChange(c.id);
              if (ref.current) {
                ref.current.open = false;
                ref.current.querySelector('summary')?.focus();
              }
            }}
          >
            <span className="color-sample" aria-hidden="true">{value === c.id ? '✓' : ''}</span>
            <span>{c.label}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

export default function TimelineSetup({ state, update, onStart, onLibrary, blocked }) {
  const [coop, setCoop] = useState(false);
  const [players, setPlayers] = useState(() => assignPlayerColors([
    { name: 'Jugador 1', mode: 'original' },
    { name: 'Jugador 2', mode: 'original' },
  ]));
  const [coopColor, setCoopColor] = useState('gold');
  const [tokens, setTokens] = useState(true),
    [goal, setGoal] = useState('10'),
    [directOnly, setDirectOnly] = useState(true),
    [error, setError] = useState('');
  const deck = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const pool = pending(state, deck),
    direct = pool.filter((t) => playbackLink(t).direct).length;
  const count = directOnly ? direct : pool.length;
  const canStart = count >= (coop ? 1 : players.length) + Number(goal) - 1;
  function player(i, patch) {
    setPlayers((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  function start() {
    try {
      setError('');
      onStart(deck, { coop, coopColor, players, tokens, goal, directOnly });
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <main className="shell setup-shell" id="main-content" tabIndex={-1}>
      <section className="setup-hero">
        <span className="eyebrow">
          <span className="live-dot" /> JUEGO DE LÍNEA TEMPORAL
        </span>
        <h1 id="screen-heading" tabIndex={-1}>
          La música tiene <em>historia.</em>
        </h1>
        <p>Escucha la canción, encuentra su lugar en el tiempo y construye tu propia colección.</p>
      </section>
      <div className="setup-grid">
        <section className="panel setup-deck">
          <span className="eyebrow">01 / MAZO</span>
          <h2>{deck.name}</h2>
          <div className="setup-count">
            <strong>{pool.length}</strong>
            <span>
              cartas pendientes
              <br />
              {direct} con enlace asociado
            </span>
          </div>
          <button className="secondary wide" onClick={onLibrary}>
            Cambiar mazo
          </button>
          <label className="check-label">
            <input
              type="checkbox"
              checked={directOnly}
              onChange={(e) => setDirectOnly(e.target.checked)}
            />{' '}
            Solo canciones con enlace directo ({direct})
          </label>
          <p className="hint">
            YouTube Music · Los demás enlaces abren una búsqueda de la canción.
          </p>
        </section>
        <section className="panel setup-mode">
          <span className="eyebrow">02 / MODALIDAD</span>
          <h2>¿Cómo jugáis?</h2>
          <div className="mode-choices">
            <button
              className={coop ? 'secondary' : 'primary'}
              aria-pressed={!coop}
              onClick={() => setCoop(false)}
            >
              Competitivo
            </button>
            <button
              className={coop ? 'primary' : 'secondary'}
              aria-pressed={coop}
              onClick={() => setCoop(true)}
            >
              Cooperativo
            </button>
          </div>
          {coop ? (
            <>
              <p>Un solo equipo. Tenéis 5 fichas; cada error cuesta una ficha.</p>
              <ColorPicker value={coopColor} onChange={setCoopColor} label="Color del equipo" />
            </>
          ) : (
            <>
              <p>Escoged el nombre, color y nivel de cada jugador o equipo.</p>
              <div className="player-setup-list">
                {players.map((p, i) => (
                  <div className="player-setup" key={i} style={playerTheme(p.color)}>
                    <label>
                      Jugador/equipo {i + 1}
                      <input
                        maxLength={40}
                        value={p.name}
                        onChange={(e) => player(i, { name: e.target.value })}
                      />
                    </label>
                    <label>
                      Nivel
                      <select value={p.mode} onChange={(e) => player(i, { mode: e.target.value })}>
                        {['original', 'pro', 'expert'].map((v) => (
                          <option value={v} key={v}>
                            {MODES[v]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <ColorPicker
                      value={p.color}
                      onChange={(color) => player(i, { color })}
                      unavailable={players.filter((_, j) => i !== j).map((x) => x.color)}
                      label={`Color de jugador/equipo ${i + 1}`}
                    />
                    {players.length > 2 && (
                      <button
                        className="secondary small"
                        onClick={() => setPlayers((a) => a.filter((_, j) => j !== i))}
                        aria-label={`Quitar jugador ${i + 1}`}
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                className="text-button"
                disabled={players.length >= 10}
                onClick={() =>
                  setPlayers((a) => assignPlayerColors([...a, { name: 'Jugador ' + (a.length + 1), mode: 'original' }]))
                }
              >
                + Añadir jugador/equipo
              </button>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={tokens}
                  onChange={(e) => setTokens(e.target.checked)}
                />{' '}
                Fichas y desafíos en Original
              </label>
            </>
          )}
          <label>
            Cartas para ganar
            <select value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="5">5 (rápida)</option>
              <option value="10">10 (original)</option>
              <option value="15">15 (larga)</option>
            </select>
          </label>
          <button className="primary large wide" disabled={blocked || !canStart} onClick={start}>
            Empezar partida →
          </button>
          {!canStart && (
            <p className="hint">No quedan suficientes canciones para esta configuración.</p>
          )}
          {error && (
            <p role="alert" className="alert error">
              {error}
            </p>
          )}
        </section>
      </div>
      <section className="panel quick-rules">
        <h2>Cómo se juega</h2>
        <div className="rules-grid">
          <div>
            <b>01</b>
            <strong>Escucha</strong>
            <p>Abre la canción en YouTube Music o escanea el QR con otro dispositivo.</p>
          </div>
          <div>
            <b>02</b>
            <strong>Coloca</strong>
            <p>Toca el hueco en tu línea temporal donde creas que encaja.</p>
          </div>
          <div>
            <b>03</b>
            <strong>Revela</strong>
            <p>La app comprueba la posición. La primera persona en completar la línea gana.</p>
          </div>
        </div>
        <details>
          <summary>Ficha de reglas y niveles</summary>
          <p>
            Original: orden cronológico; artista y título acertados dan una ficha (máximo 5). Pro:
            también artista y título; empieza con 5 fichas, sin ganar más. Experto: además el año
            exacto; empieza con 3 fichas. Competitivo: una ficha permite cambiar de canción o
            desafiar otra posición; tres fichas se canjean por una carta. Cooperativo: perdéis una
            ficha por cada error.
          </p>
        </details>
      </section>
    </main>
  );
}
