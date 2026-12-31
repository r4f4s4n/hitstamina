import { useEffect, useRef, useState } from 'react';
import { DECK_PROMPT, correctionPrompt } from '../deckPrompt.js';
import { validateImport } from '../trackImport.js';
import { createDeckId, downloadFile } from '../browser.js';
import { playable } from '../timeline.js';
import GameDialog from './GameDialog.jsx';

export default function DeckCreation({ dialogRef, blocked, onSave }) {
  const [name, setName] = useState('');
  const [raw, setRaw] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const fileInput = useRef(null), promptDetails = useRef(null), promptField = useRef(null);
  const sourceRevision = useRef(0), previewHeading = useRef(null);
  useEffect(() => { if (preview) previewHeading.current?.focus(); }, [preview]);

  function validate(text, fallbackName = '') {
    setCorrecting(false);
    setNotice('');
    setError('');
    setPreview(null);
    try {
      const result = validateImport(text, createDeckId);
      setPreview(result);
      setName(result.name || fallbackName || name);
    } catch (e) {
      setError(e.message);
    }
  }
  async function importFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const revision = ++sourceRevision.current;
    setPreview(null);
    setCorrecting(false);
    setError('');
    setRaw('');
    setNotice('');
    try {
      if (file.size > 2_000_000) throw Error('El archivo supera 2 MB');
      const text = await file.text();
      if (revision !== sourceRevision.current) return;
      setRaw(text);
      validate(text, file.name.replace(/\.[^.]+$/, '').slice(0, 70));
    } catch (e) {
      if (revision === sourceRevision.current) setError(e.message);
    }
  }
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setNotice(correcting ? 'Instrucciones copiadas. Pégalas en la conversación original.' : 'Prompt copiado. Pégalo en tu IA favorita.');
    } catch {
      if (!promptDetails.current) return;
      promptDetails.current.open = true;
      promptField.current.focus();
      promptField.current.select();
      setNotice('Selecciona y copia el prompt manualmente.');
    }
  }
  function save(tracks) {
    if (blocked || !name.trim()) return;
    if (onSave(name, tracks)) {
      ++sourceRevision.current;
      setCorrecting(false);
      setName('');
      setRaw('');
      setPreview(null);
      setNotice('');
      setError('');
      dialogRef.current?.close();
    } else {
      setError('No se pudo guardar el mazo. Revisa los datos o vuelve a intentarlo.');
    }
  }
  const dated = preview?.tracks.filter(playable) || [];
  const { total, missingLinks, tracks } = preview || {};
  const prompt = correcting && preview ? correctionPrompt(total, missingLinks) : DECK_PROMPT;
  const promptTools = (
    <>
      <button type="button" className="primary wide" onClick={copyPrompt}>
        {correcting ? 'Copiar instrucciones de corrección' : 'Copiar prompt'}
      </button>
      <p className="status" role="status">{notice}</p>
      <details ref={promptDetails}>
        <summary>Ver prompt completo</summary>
        <textarea aria-label={correcting ? 'Instrucciones de corrección' : 'Prompt para crear mazos'} ref={promptField} readOnly rows={8} value={prompt} />
        <button type="button" className="secondary wide" onClick={() => downloadFile('hitstamina-prompt.txt', prompt, 'text/plain;charset=utf-8')}>Descargar prompt</button>
      </details>
    </>
  );

  return (
    <GameDialog dialogRef={dialogRef} title="Crear mazo con IA">
      <div className="deck-create-flow">
        <input ref={fileInput} hidden type="file" accept=".json,.csv,.txt,application/json,text/csv,text/plain" aria-label="Archivo de canciones" onChange={importFile} />
        {!preview && <>
        <section>
          <span className="eyebrow">01 · COPIA EL PROMPT</span>
          <p>Úsalo en tu modelo de IA favorito. Habla con él sobre qué canciones quieres y pídele el archivo cuando la selección esté lista.</p>
          {promptTools}
        </section>
        <section>
          <span className="eyebrow">02 · IMPORTA EL ARCHIVO</span>
          <p>Carga el JSON que te proporcione la IA. No necesitas cambiar su nombre ni editarlo.</p>
          <button type="button" className="secondary wide" onClick={() => fileInput.current.click()} disabled={blocked}>Elegir archivo</button>
          <details>
            <summary>Importación manual y otras opciones</summary>
            <label>Lista JSON/CSV
              <textarea rows={5} value={raw} onChange={(e) => {
                ++sourceRevision.current;
                setRaw(e.target.value);
                setPreview(null);
                setError('');
              }} placeholder="Pega aquí el JSON o CSV" />
            </label>
            <div className="row wrap">
              <button type="button" className="secondary" disabled={blocked || !raw.trim()} onClick={() => validate(raw)}>Validar lista</button>
              <button type="button" className="text-button" onClick={() => downloadFile('plantilla-hitstamina.csv','title,artist,year,youtubeUrl\n','text/csv')}>Plantilla CSV</button>
            </div>
            {!preview && <>
              <label>Nombre del mazo
                <input maxLength={70} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis favoritas" />
              </label>
              <button type="button" className="secondary wide" disabled={blocked || !name.trim()} onClick={() => save([])}>Crear mazo vacío</button>
            </>}
          </details>
          {error && <p className="alert error" role="alert">{error}</p>}
        </section>
        </>}
        {preview && <section className="deck-import-preview" aria-label="Revisar mazo">
          <h3 ref={previewHeading} tabIndex={-1} className="eyebrow">03 · REVISA Y GUARDA</h3>
          <label>Nombre del mazo
            <input maxLength={70} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis favoritas" />
          </label>
          <div className="import-stat-grid">
            <div><strong>{total}</strong><small>En el archivo</small></div>
            <div><strong>{tracks.length}</strong><small>Para importar</small></div>
            <div><strong>{dated.length}</strong><small>Jugables</small></div>
          </div>
          {missingLinks > 0 && <p className="alert" role="status">
            {missingLinks === total
              ? (total === 1 ? 'La canción no tiene' : 'Ninguna de las ' + total + ' canciones tiene') + ' un enlace directo válido a YouTube Music.'
              : missingLinks + ' de las ' + total + ' canciones ' + (missingLinks === 1 ? 'no tiene' : 'no tienen') + ' un enlace directo válido.'}
            {' '}{tracks.length ? 'Puedes importar solo las restantes o corregir el archivo con la IA.' : 'Corrige el archivo antes de importarlo.'}
          </p>}
          <p className="hint">Solo se comprueba el formato del enlace. La disponibilidad y la grabación dependen de la selección de la IA.</p>
          {dated.length !== tracks.length && <p className="hint">{tracks.length - dated.length} canciones sin año no participarán en el juego.</p>}
          {!!preview.errors.length && <details>
            <summary>{preview.errors.length} {preview.errors.length === 1 ? 'fila omitida' : 'filas omitidas'}</summary>
            <ul>{preview.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}</ul>
            {preview.errors.length > 20 && <p>Se muestran las primeras 20.</p>}
          </details>}
          {error && <p className="alert error" role="alert">{error}</p>}
          {tracks.length > 0 && <button type="button" className="primary wide" disabled={blocked || !name.trim()} onClick={() => save(tracks)}>
            {tracks.length === total ? 'Importar mazo' : 'Importar ' + tracks.length + (tracks.length === 1 ? ' canción' : ' canciones')}
          </button>}
          {missingLinks > 0 && (correcting ? <>
            <p>Pega estas instrucciones en la conversación donde creaste el mazo. Después, carga el archivo completo corregido.</p>
            {promptTools}
            <button type="button" className="secondary wide" disabled={blocked} onClick={() => fileInput.current.click()}>Elegir archivo corregido</button>
          </> : <button type="button" className="secondary wide" onClick={() => setCorrecting(true)}>Corregir con IA</button>)}
          <button type="button" className="secondary wide" onClick={() => {
            setPreview(null);
            setCorrecting(false);
            setNotice('');
            setRaw('');
            setError('');
          }}>← Volver / elegir otro archivo</button>
        </section>}
      </div>
    </GameDialog>
  );
}
