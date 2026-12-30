import { useEffect, useRef, useState } from 'react';
import { createDeckId } from '../browser.js';
import { isBuiltInDeck } from '../game.js';
import { MAX_DECK_NAME } from '../decks.js';
import Icon from './Icon.jsx';

export default function DeckNameEditor({ deck, onCreate, onRename }) {
  const [mode, setMode] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const createRef = useRef(null);
  const renameRef = useRef(null);
  useEffect(() => {
    if (mode) inputRef.current?.focus();
  }, [mode]);
  function open(next) {
    setName(next === 'rename' ? deck.name : '');
    setError('');
    setMode(next);
  }
  function close() {
    (mode === 'rename' ? renameRef : createRef).current?.focus();
    setMode(null);
    setError('');
  }
  function submit(e) {
    e.preventDefault();
    try {
      if (mode === 'rename' ? onRename(name) : onCreate(createDeckId(), name)) close();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="deck-management">
      <div className="row wrap">
        <button
          ref={createRef}
          className="secondary"
          type="button"
          aria-expanded={mode === 'create'}
          onClick={() => (mode === 'create' ? close() : open('create'))}
        >
          <Icon name="plus" /> Crear mazo vacío
        </button>
        {!isBuiltInDeck(deck.id) && (
          <button
            ref={renameRef}
            className="secondary"
            type="button"
            aria-expanded={mode === 'rename'}
            onClick={() => (mode === 'rename' ? close() : open('rename'))}
          >
            Renombrar mazo
          </button>
        )}
      </div>
      {mode && (
        <form className="deck-name-form" onSubmit={submit}>
          <label>
            {mode === 'rename' ? 'Nuevo nombre del mazo' : 'Nombre del mazo vacío'}
            <input
              ref={inputRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              required
              maxLength={MAX_DECK_NAME}
              placeholder="Ej. Favoritas de los 80"
            />
          </label>
          <p className="hint">
            {mode === 'rename'
              ? 'Conservarás las canciones, el historial y la partida.'
              : 'Añade canciones una a una desde el formulario de abajo.'}
          </p>
          <div className="row wrap">
            <button className="primary" type="submit">
              {mode === 'rename' ? 'Guardar nombre' : 'Crear mazo'}
            </button>
            <button className="secondary" type="button" onClick={close}>
              Cancelar
            </button>
          </div>
          {error && (
            <p role="alert" className="alert error">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
