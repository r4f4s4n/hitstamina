import { useEffect, useMemo, useState } from 'react';
import {
  readState,
  freshState,
  STORAGE_KEY,
  startGame,
  recordCurrentTrack,
  revealCurrentRound,
  finishCurrentRound,
  deckProgress,
} from '../game.js';
import { buildHostUrl } from '../browser.js';
import Icon from './Icon.jsx';
import Library from './Library.jsx';
import Welcome from './Welcome.jsx';
import CompletedGame from './CompletedGame.jsx';
import RoundCard from './RoundCard.jsx';

export default function GameScreen() {
  const [state, setState] = useState(() => {
    try {
      return readState(window.localStorage);
    } catch {
      return freshState();
    }
  });
  const [view, setView] = useState('game');
  const [roundLength, setRoundLength] = useState(() =>
    [10, 20, 50].includes(state.game?.order.length) ? String(state.game.order.length) : 'all',
  );
  const [qr, setQr] = useState(false);
  const [status, setStatus] = useState('');
  const [storageError, setStorageError] = useState(false);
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
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [state]);
  useEffect(() => {
    setQr(false);
    setStatus('');
  }, [track?.id, view]);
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
    setState((s) =>
      startGame(s, deck, Math.random, roundLength === 'all' ? Infinity : Number(roundLength)),
    );
    setView('game');
  }
  function end(outcome) {
    setState((s) => finishCurrentRound(s, outcome));
  }
  function consume() {
    setState(recordCurrentTrack);
  }
  async function copy() {
    consume();
    try {
      await navigator.clipboard.writeText(link);
      setStatus('Enlace copiado.');
    } catch {
      setStatus(
        'No se pudo copiar. Mantén pulsado el botón de reproducción o preparación para compartir el enlace.',
      );
    }
  }
  async function share() {
    consume();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'HitsterBrainz · canción secreta', url: link });
        setStatus('Enlace compartido.');
      } else await copy();
    } catch (e) {
      if (e.name !== 'AbortError') setStatus('No se pudo compartir. Puedes copiar el enlace.');
    }
  }
  const completed = game && game.index >= game.order.length;
  return (
    <div className="app">
      <header className="topbar">
        <div className="top-inner">
          <button
            className="brand"
            onClick={() => setView('game')}
            aria-label="HitsterBrainz inicio"
          >
            <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" />
            <span>
              hitsterbrainz<span className="brand-dot">.</span>
            </span>
            <sup>2.0.0</sup>
          </button>
          <button
            className="secondary nav-btn"
            onClick={() => setView(view === 'library' ? 'game' : 'library')}
          >
            <Icon name="menu" size={18} />
            {view === 'library' ? 'Partida' : 'Mis mazos'}
          </button>
        </div>
      </header>
      {storageError && (
        <p className="storage-warning" role="alert">
          No se puede guardar en este navegador. Exporta tus mazos antes de cerrar.
        </p>
      )}
      {view === 'library' ? (
        <Library
          state={state}
          update={setState}
          onBack={() => setView('game')}
          onStart={start}
          roundLength={roundLength}
          setRoundLength={setRoundLength}
        />
      ) : (
        <main className={`shell game-shell ${!game ? 'home-shell' : ''}`}>
          {!game ? (
            <Welcome
              state={state}
              selected={selected}
              roundLength={roundLength}
              setRoundLength={setRoundLength}
              onStart={start}
              onLibrary={() => setView('library')}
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
              onLibrary={() => setView('library')}
            />
          ) : track ? (
            <RoundCard
              game={game}
              activeDeck={activeDeck}
              track={track}
              counts={counts}
              link={link}
              qr={qr}
              status={status}
              onToggleQR={() => {
                if (!qr) consume();
                setQr(!qr);
              }}
              onConsume={consume}
              onCopy={copy}
              onShare={share}
              onReveal={() => setState(revealCurrentRound)}
              onEnd={end}
            />
          ) : (
            <section className="panel">
              <p>No se pudo recuperar esta partida. Selecciona un mazo y empieza otra.</p>
              <button className="primary" onClick={() => setView('library')}>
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
