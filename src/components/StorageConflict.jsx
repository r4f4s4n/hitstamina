import { useState } from 'react';
import { downloadFile } from '../browser.js';
import { exportBackup } from '../backup.js';

export default function StorageConflict({ state, storageError, onReload }) {
  const [message, setMessage] = useState('');
  function download() {
    try {
      downloadFile('hitsterbrainz-copia-de-esta-ventana.json', exportBackup(state));
      setMessage('Copia de esta ventana preparada.');
    } catch {
      setMessage('No se pudo preparar la copia.');
    }
  }
  function reload() {
    if (
      !window.confirm(
        '¿Cargar los últimos datos guardados? Se sustituirá la partida de esta ventana y se cerrarán las ediciones sin guardar. Puedes descargar una copia antes.',
      )
    )
      return;
    if (!onReload()) setMessage('No se pueden leer los datos guardados en este momento.');
  }
  return (
    <section className="pwa-banner storage-conflict" aria-labelledby="conflict-heading">
      <div role="alert">
        <strong id="conflict-heading">Otra ventana cambió los datos</strong>
        <span>
          Para proteger tu historial, las acciones que modifican la partida o los mazos están
          pausadas. Carga los últimos datos guardados para seguir.
        </span>
        {storageError && (
          <span>Esta ventana contiene cambios sin guardar. Descarga una copia primero.</span>
        )}
      </div>
      <div className="conflict-actions">
        <button className="secondary" onClick={download}>
          Copia de esta ventana
        </button>
        <button className="primary" onClick={reload}>
          Cargar datos guardados
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
