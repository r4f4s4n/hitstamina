import { useRef, useState } from 'react';
import { backupSummary, exportBackup, parseBackup, MAX_BACKUP_BYTES } from '../backup.js';

import { downloadFile } from '../browser.js';

function Summary({ summary }) {
  return (
    <dl className="backup-summary">
      <div>
        <dt>Mazos propios</dt>
        <dd>{summary.customDecks}</dd>
      </div>
      <div>
        <dt>Canciones propias</dt>
        <dd>{summary.customTracks}</dd>
      </div>
      <div>
        <dt>Pistas utilizadas</dt>
        <dd>{summary.usedTracks}</dd>
      </div>
      <div>
        <dt>Partida</dt>
        <dd>{summary.activeGame ? 'En curso' : summary.rounds ? 'Terminada' : 'Ninguna'}</dd>
      </div>
    </dl>
  );
}
export default function BackupPanel({ state, update, onRestored }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const current = backupSummary(state);
  function download() {
    try {
      const now = new Date();
      downloadFile(
        `hitsterbrainz-copia-${now.toISOString().slice(0, 10)}.json`,
        exportBackup(state, now),
      );
      setError('');
      setMessage('Copia preparada. Guárdala en un lugar seguro.');
    } catch {
      setMessage('');
      setError('No se pudo preparar la copia.');
    }
  }
  async function load(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPreview(null);
    setMessage('');
    setError('');
    if (file.size > MAX_BACKUP_BYTES) {
      setError('La copia supera el límite de 5 MB.');
      return;
    }
    try {
      setPreview(parseBackup(await file.text()));
    } catch (error) {
      setError(error.message || 'No se pudo leer la copia.');
    }
  }
  function apply() {
    if (!preview) return;
    if (
      !window.confirm(
        '¿Restaurar esta copia? Sustituirá los mazos propios, el historial y la partida guardada de este dispositivo. Antes de continuar puedes descargar una copia del estado actual.',
      )
    )
      return;
    try {
      if (!update(preview.state, { requireSaved: true })) throw new Error('No se pudo guardar');
      setPreview(null);
      setError('');
      setMessage('Copia restaurada. Tus datos se han guardado en este dispositivo.');
      onRestored?.();
    } catch {
      setError('No se pudo guardar la copia. Los datos actuales se mantienen sin cambios.');
      setMessage('');
    }
  }
  return (
    <section className="panel backup-panel" aria-labelledby="backup-heading">
      <span className="eyebrow">TUS DATOS</span>
      <h2 id="backup-heading" tabIndex={-1}>
        Copia de seguridad
      </h2>
      <p>
        Guarda tus mazos propios, las canciones utilizadas y la partida en un archivo. Puedes
        recuperarlos en otro navegador o dispositivo, sin cuentas ni conexión a un servidor.
      </p>
      <Summary summary={current} />
      <div className="row wrap backup-actions">
        <button className="primary" onClick={download}>
          Descargar copia
        </button>
        <input ref={inputRef} type="file" accept=".json,application/json" onChange={load} hidden />
        <button className="secondary" onClick={() => inputRef.current.click()}>
          Importar copia
        </button>
      </div>
      {preview && (
        <div className="preview backup-preview">
          <strong>Datos de la copia</strong>
          <Summary summary={preview.summary} />
          <p className="hint">
            Restaurar reemplazará los datos locales de este dispositivo. La selección de mazos
            oficiales se mantiene actualizada.
          </p>
          <div className="row wrap">
            <button className="primary" onClick={apply}>
              Restaurar copia
            </button>
            <button className="secondary" onClick={() => setPreview(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <div role="status" className={error ? 'alert error' : message ? 'alert' : ''}>
        {error || message}
      </div>
      <p className="hint backup-footnote">
        La copia no contiene audio, claves ni credenciales de Qobuz. Si borras los datos del
        navegador, podrás usar este archivo para recuperarlos.
      </p>
    </section>
  );
}
