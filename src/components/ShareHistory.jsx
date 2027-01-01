import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { previewShare, shareLinks, readShare } from '../shareHistory.js';
import GameDialog from './GameDialog.jsx';
import './sharing.css';

export function SharePart({ part, index, length, archive = false }) {
  const [qr, setQr] = useState('');
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState(false);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(part.url, { width: 640, margin: 4, errorCorrectionLevel: 'M' })
      .then((data) => { if (live) setQr(data); })
      .catch(() => { if (live) setNotice('No se pudo crear el QR. Comparte el enlace.'); });
    return () => { live = false; };
  }, [part.url]);
  const text = archive ? 'Hitstamina · Partidas compartidas' : 'Hitstamina · Canciones utilizadas' + (length > 1 ? ' · ' + (index + 1) + '/' + length : '');
  async function copy() {
    try {
      await navigator.clipboard.writeText(part.url);
      setNotice('Enlace copiado.');
    } catch { setManual(true); }
  }
  async function send() {
    try { await navigator.share({ title: 'Hitstamina', text, url: part.url }); }
    catch (e) { if (e.name !== 'AbortError') setManual(true); }
  }
  return <>
    {qr && <img className="share-qr" alt={archive ? 'QR de partidas completas' : 'QR para incorporar canciones al historial'} src={qr} />}
    <p>Escanea con la cámara del móvil o envía el enlace al grupo.</p>
    {navigator.share && <button className="primary" onClick={send}>Compartir enlace</button>}
    <a className="secondary" target="_blank" rel="noopener noreferrer"
      href={'https://wa.me/?text=' + encodeURIComponent(text + '\n' + part.url)}>Enviar por WhatsApp</a>
    <button className="secondary" onClick={copy}>Copiar enlace</button>
    {manual && <label>Enlace para copiar<input readOnly value={part.url} onFocus={(e) => e.target.select()} /></label>}
    {notice && <p role="status">{notice}</p>}
  </>;
}

export function ShareHistory({ state, full = false, blocked }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [index, setIndex] = useState(0);
  const title = full ? 'Compartir todas las canciones usadas' : 'Compartir solo canciones';
  const links = data?.links || [];
  if (!full && !state.match?.sharedIds?.length) return null;
  return <>
    <button className={full ? 'secondary' : 'secondary wide'} aria-haspopup="dialog"
      disabled={blocked || (full && !state.globalHistory.length)} onClick={() => {
        setData(shareLinks(state, full, location.href));
        setIndex(0);
        dialog.current.showModal();
      }}>{title}</button>
    <GameDialog dialogRef={dialog} title={title} onClose={() => setData(null)}>
      {data && <div className="history-share">
        <strong>{data.total} canciones · {full ? 'Todos los mazos' : 'Solo esta partida'}</strong>
        <p className="hint">Solo identificadores de canciones. No se envían equipos, resultados ni datos personales.</p>
        {!!data.omitted && <p role="status">{data.omitted} sin identificador compatible.</p>}
        {links.length > 1 && <>
          <p>Comparte cada parte para incluir todas las canciones.</p>
          <div className="share-parts">
            <button className="secondary" disabled={!index} onClick={() => setIndex(index-1)}>Anterior</button>
            <strong>{index+1}/{links.length}</strong>
            <button className="secondary" disabled={index+1 === links.length} onClick={() => setIndex(index+1)}>Siguiente</button>
          </div>
        </>}
        {links[index] && <SharePart key={index} part={links[index]} index={index} length={links.length} />}
      </div>}
    </GameDialog>
  </>;
}

// A messenger may open a separate browser with a different local store.
// Accept just the data fragment in the installed app, never navigate to pasted URLs.
export function PasteShare() {
  const [invalid, setInvalid] = useState(false);
  function open(e) {
    e.preventDefault();
    const input = e.currentTarget.elements.link;
    const value = input.value.trim();
    const hash = value.slice(value.indexOf('#'));
    try {
      if (!hash.startsWith('#partidas=')) readShare(hash);
      input.value = '';
      setInvalid(false);
      location.hash = hash;
    } catch { setInvalid(true); }
  }
  return <form className="paste-share" onSubmit={open}>
    <label>Enlace de otra partida
      <input type="text" name="link" required maxLength={2048} placeholder="Pega el enlace de Hitstamina" />
    </label>
    <button className="secondary">Revisar enlace</button>
    {invalid && <p role="alert">No se reconoce el enlace. Comprueba que esté completo.</p>}
  </form>;
}

export function ReceiveHistory({ state, update, blocked }) {
  const dialog = useRef(null);
  const [fragment, setFragment] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    function open() {
      if (!location.hash.startsWith('#escuchadas=')) return;
      setFragment(location.hash);
      setStatus('');
      dialog.current.showModal();
    }
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  const close = () => dialog.current.close();
  let preview;
  if (fragment && !status) {
    try { preview = previewShare(state, fragment); } catch { /* invalid link */ }
  }
  return <GameDialog dialogRef={dialog} title="Canciones compartidas" onClose={() => {
    setFragment('');
    if (location.hash.startsWith('#escuchadas=')) history.replaceState(history.state, '', location.pathname + location.search);
  }}>
    <div className="history-share">
      {status ? <p role="status">{status}</p> : !preview ?
        <p role="alert">Enlace incompleto o incompatible. Pide que te lo envíen de nuevo.</p> : <>
        <strong>{preview.label} · {preview.total} canciones</strong>
        <p>Ya en tu historial · {preview.total - preview.added}</p>
        <p>Por añadir · {preview.added}</p>
        {preview.added ? <>
          <p className="hint">Se evitarán en todos tus mazos. Se conservan tus datos y el turno en curso.</p>
          <button className="primary" disabled={blocked} onClick={() => {
            if (update(preview.next, { requireSaved: true }))
              setStatus('Añadidas al historial · ' + preview.added);
            else setStatus('No se ha guardado. Revisa el almacenamiento y vuelve a abrir el enlace.');
          }}>Incorporar al historial</button>
        </> : <p>Ya tienes todas estas canciones en tu historial.</p>}
      </>}
      {blocked && <p role="alert">Cierra esta ventana, carga los datos guardados y vuelve a abrir el enlace.</p>}
      <button className="secondary" onClick={close}>{!status && preview?.added ? 'Cancelar' : 'Listo'}</button>
    </div>
  </GameDialog>;
}
