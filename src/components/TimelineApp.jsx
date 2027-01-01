import { ReceiveRecords } from './ArchiveTransfer.jsx';
import Archive from './Archive.jsx';
import Recovery from './Recovery.jsx';
import { rematch } from '../matchArchive.js';
import '../styles/archive.css';
import { ReceiveHistory } from './ShareHistory.jsx';
import { useEffect, useRef, useState } from 'react';
import { useV3State } from '../useV3State.js';
import { startMatch } from '../timeline.js';
import { downloadFile } from '../browser.js';
import { exportV3 } from '../v3state.js';
import PwaStatus from './PwaStatus.jsx';
import TimelineSetup, { initialTeamDraft } from './TimelineSetup.jsx';
import TimelineGame from './TimelineGame.jsx';
import TimelineHome from './TimelineHome.jsx';
import RulesDialog from './RulesDialog.jsx';
import TimelineLibrary from './TimelineLibrary.jsx';
import { visibleFestivalStage } from '../festival.js';
import { useVisibleViewportHeight, useInstallPrompt, useScreenFocus } from '../hooks/useAppShell.js';

export default function TimelineApp() {
  const { state, update, storageError, conflict, syncRevision, reloadLatest } = useV3State();
  const [view, setView] = useState(() => location.hash === '#recuperar' ? 'recovery' : (state.match ? 'game' : 'decks'));
  const [draft, setDraft] = useState(initialTeamDraft);
  const [libraryBack, setLibraryBack] = useState('decks');
  const rulesDialog = useRef(null);
  const appRef = useRef(null);
  useVisibleViewportHeight(appRef);
  const { canInstall, promptInstall } = useInstallPrompt();
  useScreenFocus(view);

  useEffect(() => {
    const route = () => { if (location.hash === '#recuperar') setView('recovery'); };
    window.addEventListener('hashchange',route);
    return () => window.removeEventListener('hashchange',route);
  }, []);
  function archive() {
    if (location.hash === '#recuperar') history.replaceState(history.state,'',location.pathname+location.search);
    setView('archive');
  }
  function replay(r) {
    if (!update(s=>({...s,selectedId:r.deckId}))) return;
    const defaults = initialTeamDraft();
    const config = rematch(r);
    setDraft({...defaults,...config, players:r.coop ? defaults.players : config.players});
    setView('setup');
  }
  function home() {
    if (location.hash === '#recuperar') history.replaceState(history.state,'',location.pathname+location.search);
    setView('decks');
  }
  function openLibrary() {
    setLibraryBack(view);
    setView('library');
  }
  function backFromLibrary() {
    setView(libraryBack === 'game' ? (state.match ? 'game' : 'decks') : libraryBack);
  }
  function start(deck, config) {
    if (
      state.match &&
      state.match.phase !== 'finished' &&
      !window.confirm(
        '¿Empezar una partida nueva? Se conservará el historial, pero se sustituirá la partida actual.',
      )
    )
      return;
    if (update((s) => startMatch(s, deck, config))) {
      setDraft(initialTeamDraft());
      setView('game');
    }
  }
  const selected = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const stage = visibleFestivalStage(view, selected?.id, state.match?.deckId);
  return (
    <div data-stage={stage} ref={appRef} className={'app timeline-app' + (view === 'game' && state.match ? ' in-game' : ' in-wizard')}>
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <header className="topbar">
        <div className="top-inner">
          <button className="brand" aria-label="Hitstamina. 3.0.0, inicio" onClick={home}>
            <img className="brand-wordmark" src={import.meta.env.BASE_URL + 'wordmark.svg'} alt="" />
            <sup>3.0.0</sup>
          </button>
          <div className="top-controls">
            <button className="secondary help-button" aria-label="Cómo se juega" onClick={() => rulesDialog.current?.showModal()}>?</button>
            <button
              className="secondary nav-btn"
              onClick={() => (view === 'library' ? backFromLibrary() : openLibrary())}
            >
              {view === 'library' ? (libraryBack === 'game' ? 'Juego' : 'Volver') : 'Mis mazos'}
            </button>
          </div>
        </div>
      </header>
      <PwaStatus />
      {conflict && (
        <section className="pwa-banner storage-conflict">
          <div role="alert">
            <strong>Otra ventana cambió los datos</strong>
            <span>Para proteger tus cartas, carga los datos guardados antes de continuar.</span>
          </div>
          <div className="conflict-actions">
            <button
              className="secondary"
              onClick={() => downloadFile('hitstamina-copia-ventana.json', exportV3(state))}
            >
              Copia de esta ventana
            </button>
            <button
              className="primary"
              onClick={() => {
                if (window.confirm('¿Cargar los últimos datos guardados?') && reloadLatest())
                  setView('game');
              }}
            >
              Cargar datos guardados
            </button>
          </div>
        </section>
      )}
      {storageError && (
        <p role="alert" className="storage-warning">
          No se puede guardar. Descarga una copia antes de cerrar.
        </p>
      )}
      {view === 'recovery' ? (
        <Recovery state={state} update={update} blocked={conflict} done={archive} />
      ) : view === 'archive' ? (
        <Archive state={state} update={update} blocked={conflict} back={home} replay={replay} />
      ) : view === 'library' ? (
        <TimelineLibrary
          key={syncRevision}
          state={state}
          update={update}
          blocked={conflict}
          onBack={backFromLibrary}
        />
      ) : view === 'game' && state.match ? (
        <TimelineGame
          key={syncRevision + ':' + state.match.deckId}
          state={state}
          update={update}
          blocked={conflict}
          onArchive={archive}
          onLibrary={openLibrary}
          onSetup={() => setView('decks')}
        />
      ) : view === 'setup' ? (
        <TimelineSetup
          state={state}
          draft={draft}
          setDraft={setDraft}
          onStart={start}
          onBack={() => setView('decks')}
          blocked={conflict}
        />
      ) : (
        <TimelineHome onArchive={archive} state={state} blocked={conflict} onSelect={(id) => update((s) => ({ ...s, selectedId: id }))}
          onNext={() => setView('setup')} onResume={() => setView('game')} />
      )}
      <ReceiveRecords state={state} blocked={conflict} update={update} onArchive={archive}/>
      <ReceiveHistory state={state} blocked={conflict} update={update} />
      <RulesDialog dialogRef={rulesDialog} />
      {canInstall && view === 'decks' && (
        <button className="secondary install-pwa" onClick={promptInstall}>
          Instalar app
        </button>
      )}
    </div>
  );
}
