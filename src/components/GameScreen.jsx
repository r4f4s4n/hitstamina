import { useEffect, useMemo, useRef, useState } from 'react';
import {
  startGame,
  recordCurrentTrack,
  revealCurrentRound,
  finishCurrentRound,
  endGame,
  usedTracks,
  deckProgress,
} from '../game.js';
import { buildHostUrl } from '../browser.js';
import { usePersistentGameState } from '../usePersistentGameState.js';
import Icon from './Icon.jsx';
import Library from './Library.jsx';
import Welcome from './Welcome.jsx';
import CompletedGame from './CompletedGame.jsx';
import RoundCard from './RoundCard.jsx';
import PwaStatus from './PwaStatus.jsx';
import StorageConflict from './StorageConflict.jsx';
import DisplayToggle from './DisplayToggle.jsx';

export default function GameScreen({ largeText, onToggleText }) {
  const {
    state,
    update: setState,
    storageError,
    conflict,
    syncRevision,
    reloadLatest,
  } = usePersistentGameState();
  const [view, setView] = useState('game');
  const [roundLength, setRoundLength] = useState(() =>
    [10, 20, 50].includes(state.game?.order.length) ? String(state.game.order.length) : 'all',
  );
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia('(display-mode: standalone)').matches,
  );
  useEffect(() => {
    function before(e) {
      e.preventDefault();
      setInstallPrompt(e);
    }
    function after() {
      setInstalled(true);
      setInstallPrompt(null);
    }
    window.addEventListener('beforeinstallprompt', before);
    window.addEventListener('appinstalled', after);
    return () => {
      window.removeEventListener('beforeinstallprompt', before);
      window.removeEventListener('appinstalled', after);
    };
  }, []);
  async function installApp() {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
    } finally {
      setInstallPrompt(null);
    }
  }
  const game = state.game;
  const activeDeck = state.decks.find((d) => d.id === game?.deckId);
  const selected = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const track = activeDeck?.tracks.find((t) => t.id === game?.order[game.index]);
  const link = track ? track.url || buildHostUrl(track.id, window.location.href) : null;
  const counts = useMemo(
    () => ({
      correct: game?.results.filter((r) => r.outcome === 'correct').length || 0,
      incorrect: game?.results.filter((r) => r.outcome === 'incorrect').length || 0,
      skipped: game?.results.filter((r) => r.outcome === 'skipped').length || 0,
    }),
    [game],
  );
  function start(deck) {
    if (!deckProgress(state, deck).remaining) {
      setView('library');
      return;
    }
    if (
      game &&
      game.index < game.order.length &&
      !window.confirm(
        '¿Empezar una partida nueva? Se reinicia la puntuación, pero se conservan las canciones utilizadas.',
      )
    )
      return;
    if (
      !setState((s) =>
        startGame(s, deck, Math.random, roundLength === 'all' ? Infinity : Number(roundLength)),
      )
    )
      return;
    navigate('game');
  }
  function end(outcome) {
    setState((s) => finishCurrentRound(s, outcome));
  }
  function consume() {
    return setState(recordCurrentTrack);
  }
  const completed = game && game.index >= game.order.length;
  // Move keyboard/screen-reader focus only when the screen or round changes,
  // not when a user types in a form, shows a QR or records a song.
  const screenKey =
    syncRevision +
    ':' +
    (view === 'library'
      ? 'library'
      : !game
        ? 'welcome'
        : completed
          ? 'completed'
          : `${game.deckId}:${game.index}:${track?.id}:${game.revealed}`);
  const previousScreen = useRef(screenKey);
  useEffect(() => {
    if (previousScreen.current === screenKey) return;
    previousScreen.current = screenKey;
    document.getElementById('screen-heading')?.focus();
  }, [screenKey]);
  function navigate(next) {
    if (next === 'game' && window.location.hash) {
      const url = new URL(window.location.href);
      url.hash = '';
      window.history.replaceState(window.history.state, '', url);
    }
    setView(next);
  }
  return (
    <div className={`app${largeText ? ' reading-mode' : ''}`}>
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <header className="topbar">
        <div className="top-inner">
          <button
            className="brand"
            onClick={() => navigate('game')}
            aria-label="HitsterBrainz. 2.0.0, inicio"
          >
            <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" />
            <span>
              hitsterbrainz<span className="brand-dot">.</span>
            </span>
            <sup>2.0.0</sup>
          </button>
          <div className="top-controls">
            <DisplayToggle largeText={largeText} onToggle={onToggleText} />
            <button
              className="secondary nav-btn"
              aria-controls="main-content"
              onClick={() => navigate(view === 'library' ? 'game' : 'library')}
            >
              <Icon name="menu" size={18} />
              {view === 'library' ? 'Partida' : 'Mis mazos'}
            </button>
          </div>
        </div>
      </header>
      <PwaStatus />
      {conflict && (
        <StorageConflict state={state} storageError={storageError} onReload={reloadLatest} />
      )}
      {storageError && (
        <p className="storage-warning" role="alert">
          No se puede guardar en este navegador. Descarga una copia de seguridad antes de cerrar.
        </p>
      )}
      {view === 'library' ? (
        <Library
          key={syncRevision}
          state={state}
          update={setState}
          onBack={() => navigate('game')}
          onStart={start}
          roundLength={roundLength}
          setRoundLength={setRoundLength}
        />
      ) : (
        <main
          id="main-content"
          tabIndex={-1}
          className={`shell game-shell ${!game ? 'home-shell' : ''}`}
        >
          {!game ? (
            <Welcome
              state={state}
              selected={selected}
              roundLength={roundLength}
              setRoundLength={setRoundLength}
              onStart={start}
              onLibrary={() => navigate('library')}
              installed={installed}
              installPrompt={installPrompt}
              installApp={installApp}
            />
          ) : completed ? (
            <CompletedGame
              state={state}
              game={game}
              activeDeck={activeDeck}
              counts={counts}
              roundLength={roundLength}
              setRoundLength={setRoundLength}
              onStart={start}
              onLibrary={() => navigate('library')}
            />
          ) : track ? (
            <RoundCard
              key={`${syncRevision}:${game.deckId}:${game.index}:${track.id}`}
              blocked={conflict}
              game={game}
              activeDeck={activeDeck}
              track={track}
              counts={counts}
              link={link}
              onConsume={consume}
              onReveal={() => setState(revealCurrentRound)}
              onEnd={end}
              currentUsed={usedTracks(state, game.deckId).includes(track.id)}
              onFinish={() => setState(endGame)}
            />
          ) : (
            <section className="panel">
              <h1 id="screen-heading" tabIndex={-1}>
                Partida no disponible
              </h1>
              <p>No se pudo recuperar esta partida. Selecciona un mazo y empieza otra.</p>
              <button className="primary" onClick={() => navigate('library')}>
                Mis mazos
              </button>
            </section>
          )}
        </main>
      )}
      <footer>
        <span>HITSTERBRAINZ 2.0.0</span>
        <span>
          Solo enlaces · Sin streaming dentro de la app · Metadatos y enlaces · Proyecto no afiliado
          a Qobuz
        </span>
      </footer>
    </div>
  );
}
