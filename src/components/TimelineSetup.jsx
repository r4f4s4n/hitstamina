import { useRef, useState } from 'react';
import { pending, MODES } from '../timeline.js';
import { playbackLink } from '../youtube.js';
import { PLAYER_COLORS, playerColor, playerTheme, assignPlayerColors } from '../playerColors.js';
import { TEAM_NAMES, randomTeamName, teamNameKey, teamLabel } from '../teamNames.js';
import GameDialog from './GameDialog.jsx';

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

export default function TimelineSetup({ state, onStart, onBack, blocked, draft, setDraft }) {
  const { coop, players, coopName, coopColor, tokens, goal, directOnly } = draft;
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const editDialog = useRef(null);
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
  const visiblePlayers = coop ? [{ name: coopName, color: coopColor, mode: 'coop' }] : players;
  const edited = editing === null ? null : visiblePlayers[editing];
  function edit(i) {
    setEditing(i);
    editDialog.current?.showModal();
  }
  function editPlayer(patch) {
    if (coop) change({ ...(patch.name !== undefined ? { coopName: patch.name } : {}), ...(patch.color !== undefined ? { coopColor: patch.color } : {}) });
    else player(editing, patch);
  }
  return (
    <main className="shell wizard-shell teams-step" id="main-content" tabIndex={-1}>
      <div className="wizard-heading">
        <span className="eyebrow">02 / 02 · EQUIPOS · {deck.name}</span>
        <h1 id="screen-heading" tabIndex={-1}>¿Quién juega<span className="accent">?</span></h1>
      </div>
      <div className="mode-choices">
        <button className={coop ? 'secondary' : 'primary'} aria-pressed={!coop} onClick={() => change({ coop: false })}>Competitivo</button>
        <button className={coop ? 'primary' : 'secondary'} aria-pressed={coop} onClick={() => change({ coop: true })}>Cooperativo</button>
      </div>
      <div className="team-roster-heading">
        <h2>{coop ? 'Equipo único' : players.length + ' equipos'}</h2>
        {!coop && <button className="text-button" disabled={players.length >= 10}
          onClick={() => setPlayers((a) => assignPlayerColors([...a, { name: randomTeamName(a.map((p) => p.name)), mode: 'original' }]))}>+ Añadir equipo</button>}
      </div>
      <div className="wizard-scroll team-roster" role="group" aria-label="Equipos configurados">
        {visiblePlayers.map((p, i) => (
          <div className="team-tile" key={i} style={playerTheme(p.color)}>
            <button type="button" className="team-edit" onClick={() => edit(i)}>
              <span className="team-tile-number" aria-hidden="true">{i + 1}</span>
              <span className="team-tile-copy"><strong className="team-setup-title">{teamLabel(p.name)}</strong>
                <small>{MODES[p.mode]} · {playerColor(p.color).label}</small></span>
              <span className="team-edit-label">Editar ›</span>
            </button>
            {!coop && players.length > 2 && <button className="team-remove secondary" aria-label={'Quitar equipo ' + (i + 1)}
              onClick={() => setPlayers((a) => a.filter((_, j) => j !== i))}>×</button>}
          </div>
        ))}
      </div>
      <div className="wizard-config panel">
        <label className="goal-label">Cartas para ganar
          <select value={goal} onChange={(e) => change({ goal: e.target.value })}>
            <option value="5">5 (rápida)</option><option value="10">10 (original)</option><option value="15">15 (larga)</option>
          </select>
        </label>
        {!coop && <label className="check-label"><input type="checkbox" checked={tokens} onChange={(e) => change({ tokens: e.target.checked })} /> Fichas y desafíos en Original (carta 0)</label>}
        <label className="check-label"><input type="checkbox" checked={directOnly} onChange={(e) => change({ directOnly: e.target.checked })} /> Solo enlaces directos ({direct})</label>
      </div>
      <div className="wizard-actions">
        {!canStart && <p className="hint" role="status">No quedan suficientes canciones para esta configuración.</p>}
        {error && <p role="alert" className="alert error">{error}</p>}
        <div className="wizard-action-row">
          <button className="secondary" onClick={onBack}>← Mazo</button>
          <button className="primary large" disabled={blocked || !canStart} onClick={start}>Empezar partida →</button>
        </div>
      </div>
      <GameDialog dialogRef={editDialog} title="Editar equipo" onClose={() => setEditing(null)}>
        {edited && <div className="player-setup team-editor" style={playerTheme(edited.color)}>
          <TeamNamePicker name={edited.name} index={editing} onChange={(name) => editPlayer({ name })}
            unavailable={coop ? [] : players.filter((_, j) => editing !== j).map((p) => p.name)} />
          {!coop && <label>Nivel
            <select value={edited.mode} onChange={(e) => editPlayer({ mode: e.target.value })}>
              {['original', 'pro', 'expert'].map((v) => <option value={v} key={v}>{MODES[v]}</option>)}
            </select>
          </label>}
          <ColorPicker value={edited.color} onChange={(color) => editPlayer({ color })}
            unavailable={coop ? [] : players.filter((_, j) => editing !== j).map((p) => p.color)} label={'Color del equipo ' + (editing + 1)} />
          <button className="primary wide" onClick={() => editDialog.current?.close()}>Listo</button>
        </div>}
      </GameDialog>
    </main>
  );
}
