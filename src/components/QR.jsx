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
      width: 224,
      margin: 2,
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
    <div className="qr-box">
      {img ? (
        <img src={img} width="224" height="224" alt="Código QR para preparar esta canción" />
      ) : (
        <p>{error ? 'No se pudo generar el QR. Copia el enlace.' : 'Preparando QR…'}</p>
      )}
      <p>
        {host
          ? 'Escanéalo con el móvil de quien pone la música. Allí verá el texto de búsqueda en Qobuz.'
          : 'Escanéalo desde el móvil que reproducirá la canción. No mires la pantalla de Qobuz si estás jugando.'}
      </p>
    </div>
  );
}
