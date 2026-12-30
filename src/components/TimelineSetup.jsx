import { useRef, useState } from 'react';
import { pending, MODES } from '../timeline.js';
import { playbackLink } from '../youtube.js';
import { PLAYER_COLORS, playerColor, playerTheme, assignPlayerColors } from '../playerColors.js';
import { TEAM_NAMES, randomTeamName, teamNameKey, teamLabel } from '../teamNames.js';

function TeamNamePicker({ name, onChange, unavailable = [], index = 0 }) {
  const reserved = new Set(unavailable.map(teamNameKey));
  return (
    <div className="team-name-picker">
      <strong className="team-setup-title">{teamLabel(name)}</strong>
      <label>
        Nombre
        <input
          aria-label={`Nombre del equipo ${index + 1}`}
          maxLength={40}
          placeholder="Nombre personalizado"
          value={name}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <select
        aria-label={`Elegir nombre del equipo ${index + 1} de la lista`}
        value=""
        onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
      >
        <option value="" disabled>Elegir otro nombre de la lista</option>
        {TEAM_NAMES.map((option) => (
          <option key={option} value={option} disabled={reserved.has(teamNameKey(option)) || teamNameKey(name) === teamNameKey(option)}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function initialTeamDraft() {
  const first = randomTeamName();
  return {
    coop: false,
    players: assignPlayerColors([
      { name: first, mode: 'original' },
      { name: randomTeamName([first]), mode: 'original' },
    ]),
    coopName: randomTeamName(),
    coopColor: 'gold',
    tokens: true,
    goal: '10',
    directOnly: true,
  };
}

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

export default function TimelineSetup({ state, onStart, onLibrary, blocked, draft, setDraft }) {
  const { coop, players, coopName, coopColor, tokens, goal, directOnly } = draft;
  const [error, setError] = useState('');
  function change(patch) {
    setError('');
    setDraft((d) => ({ ...d, ...patch }));
  }
  function setPlayers(fn) {
    setError('');
    setDraft((d) => ({ ...d, players: fn(d.players) }));
  }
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
      onStart(deck, { coop, coopName, coopColor, players, tokens, goal, directOnly });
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
              onChange={(e) => change({ directOnly: e.target.checked })}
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
              onClick={() => change({ coop: false })}
            >
              Competitivo
            </button>
            <button
              className={coop ? 'primary' : 'secondary'}
              aria-pressed={coop}
              onClick={() => change({ coop: true })}
            >
              Cooperativo
            </button>
          </div>
          {coop ? (
            <>
              <p>Un solo equipo. Tenéis 5 fichas; cada error cuesta una ficha.</p>
              <div className="player-setup" style={playerTheme(coopColor)}>
                <TeamNamePicker name={coopName} onChange={(name) => change({ coopName: name })} />
                <ColorPicker value={coopColor} onChange={(color) => change({ coopColor: color })} label="Color del equipo" />
              </div>
            </>
          ) : (
            <>
              <p>Escoged el nombre, color y nivel de cada equipo.</p>
              <div className="player-setup-list">
                {players.map((p, i) => (
                  <div className="player-setup" key={i} style={playerTheme(p.color)}>
                    <TeamNamePicker
                      name={p.name}
                      index={i}
                      onChange={(name) => player(i, { name })}
                      unavailable={players.filter((_, j) => i !== j).map((x) => x.name)}
                    />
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
                      label={`Color del equipo ${i + 1}`}
                    />
                    {players.length > 2 && (
                      <button
                        className="secondary small"
                        onClick={() => setPlayers((a) => a.filter((_, j) => j !== i))}
                        aria-label={`Quitar equipo ${i + 1}`}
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
                  setPlayers((a) => assignPlayerColors([...a, { name: randomTeamName(a.map((p) => p.name)), mode: 'original' }]))
                }
              >
                + Añadir equipo
              </button>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={tokens}
                  onChange={(e) => change({ tokens: e.target.checked })}
                />{' '}
                Fichas y desafíos en Original (carta 0 incluida)
              </label>
            </>
          )}
          <label>
            Cartas para ganar
            <select value={goal} onChange={(e) => change({ goal: e.target.value })}>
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
            <p>La app comprueba la posición. El primer equipo en completar la línea gana.</p>
          </div>
        </div>
        <details>
          <summary>Ficha de reglas y niveles</summary>
          <p>
            Original: empieza con 1 ficha y juega la carta 0 para ganar la segunda si aciertas artista y título. Después, orden cronológico; artista y título acertados dan una ficha (máximo 5). Pro:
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
