import { Karaoke } from './Karaoke.jsx';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { playbackLink } from '../../youtube.js';
import GameDialog from '../GameDialog.jsx';

function MusicQR({ url }) {
  const [data, setData] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { width: 256, margin: 4, errorCorrectionLevel: 'M' })
      .then((x) => {
        if (live) setData(x);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [url]);
  return (
    <div className="qr-box">
      {data ? (
        <img src={data} alt="Código QR de YouTube Music" width="256" height="256" />
      ) : (
        <p role="status">{error ? 'No se pudo generar el QR' : 'Generando QR…'}</p>
      )}
      <p>Enlace a la canción en YouTube Music.</p>
    </div>
  );
}
export default function Playback({ track, onUse, blocked, warmup = false }) {
  const qrDialog = useRef(null);
  const [show, setShow] = useState(false), [copied, setCopied] = useState('');
  const link = playbackLink(track);
  if (!link.direct) return <p role="status">Esta carta antigua no tiene enlace directo. Añádelo en Mis mazos.</p>;
  return (
    <section className="music-panel" aria-label="Canción secreta">
      <div className="music-heading">
        <div className="mini-record" aria-hidden="true">?</div>
        <h2>{warmup ? '¿Qué canción es?' : 'Canción secreta'}</h2>
        <Karaoke track={track} blocked={blocked} onUse={onUse}/>
      </div>
      <div className="music-controls">
        <a
          className="yt-open"
          href={blocked ? undefined : link.url}
          aria-disabled={blocked}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (!onUse()) e.preventDefault();
          }}
          onAuxClick={(e) => {
            if (e.button === 1 && !onUse()) e.preventDefault();
          }}
        >
          <span aria-hidden="true">▶</span>
          Abrir canción
          <span aria-hidden="true">↗</span>
        </a>
        <button className="secondary" disabled={blocked} aria-haspopup="dialog" onClick={() => {
          if (onUse()) {
            setShow(true);
            setCopied('');
            qrDialog.current?.showModal();
          }
        }}>Código QR</button>
      </div>
      <GameDialog dialogRef={qrDialog} title="Código QR" onClose={() => setShow(false)}>
        {show && !blocked && <MusicQR url={link.url} />}
        <button className="secondary wide" disabled={blocked} onClick={async () => {
          if (!onUse()) return;
          try {
            await navigator.clipboard.writeText(link.url);
            setCopied('Enlace copiado.');
          } catch {
            setCopied('No se pudo copiar. Usa el botón o el QR.');
          }
        }}>Copiar enlace</button>
        <p role="status" className="status">{copied}</p>
      </GameDialog>
    </section>
  );
}
