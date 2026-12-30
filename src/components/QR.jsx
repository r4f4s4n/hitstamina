import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QR({ url, host = false }) {
  const [img, setImg] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    setImg('');
    setError(false);
    QRCode.toDataURL(url, {
      width: 256,
      margin: 4,
      color: { dark: '#111218', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((data) => {
        if (live) setImg(data);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [url]);
  return (
    <div className="qr-box" id="round-qr">
      {img ? (
        <img src={img} width="256" height="256" alt="Código QR para preparar esta canción" />
      ) : (
        <p role="status">
          {error ? 'No se pudo generar el QR. Copia el enlace.' : 'Preparando QR…'}
        </p>
      )}
      <p>
        {host
          ? 'Escanéalo con el móvil del DJ. Solo allí aparecerán el título y el texto para buscar en Qobuz.'
          : 'Escanéalo desde el móvil que reproducirá la canción. No mires la pantalla de Qobuz si estás jugando.'}
      </p>
    </div>
  );
}
