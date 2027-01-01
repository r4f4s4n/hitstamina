import { useRef, useState } from 'react';
import { exportV3, importV3 } from '../../v3state.js';
import { downloadFile } from '../../browser.js';
import { historyForState } from '../../globalHistory.js';

export default function LibraryBackup({ state, update, blocked, onError, onRestored }) {
  const backupFile = useRef(null);
  const [restoring, setRestoring] = useState(null);

  async function file(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 5_000_000) throw Error('Archivo demasiado grande');
      setRestoring(importV3(await f.text()));
      onError('');
    } catch (e) {
      onError(e.message);
      setRestoring(null);
    }
  }
  return (
    <section className="panel" id="backup">
      <span className="eyebrow">TUS DATOS</span>
      <h2>Copia de seguridad</h2>
      <p>
        Guarda mazos propios, enlaces, historial, partidas e integrantes. También puede importar una copia de la
        versión 2.0 y conservar los mazos e historial.
      </p>
      <div className="row wrap">
        <button
          className="primary"
          onClick={() => downloadFile('hitstamina-3-copia.json', exportV3(state))}
        >
          Descargar copia
        </button>
        <input
          ref={backupFile}
          hidden
          type="file"
          accept=".json"
          onChange={file}
        />
        <button
          className="secondary"
          disabled={blocked}
          onClick={() => backupFile.current.click()}
        >
          Importar copia
        </button>
      </div>
      {restoring && (
        <div className="preview">
          <p>
            {restoring.decks.length} mazos · {historyForState(restoring).length}{' '}
            canciones utilizadas en total.
          </p>
          <button
            className="primary"
            disabled={blocked}
            onClick={() => {
              if (
                window.confirm('¿Sustituir los datos locales por esta copia?') &&
                update(restoring, { requireSaved: true })
              ) {
                setRestoring(null);
                onRestored();
              }
            }}
          >
            Restaurar copia
          </button>
          <button className="secondary" onClick={() => setRestoring(null)}>
            Cancelar
          </button>
        </div>
      )}
    </section>
  );
}
