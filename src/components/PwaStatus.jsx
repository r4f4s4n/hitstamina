import {usePwaStatus} from '../pwa.js';

export default function PwaStatus(){
  const {offline,updateAvailable,updating,update}=usePwaStatus();
  return <>
    {offline&&<div className="pwa-banner offline-banner" role="status"><strong>Sin conexión</strong><span>El juego guardado sigue disponible. Para reproducir en YouTube Music necesitarás conexión.</span></div>}
    {updateAvailable&&<div className="pwa-banner update-banner"><div role="status"><strong>{updating?'Actualizando…':'Nueva versión disponible'}</strong><span>Se conservan tus mazos, historial y partida. Termina cualquier edición antes de actualizar.</span></div><button className="secondary" disabled={updating} onClick={update}>Actualizar app</button></div>}
  </>;
}
