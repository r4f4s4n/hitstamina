import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { fetchLyrics, guestLink } from '../../karaoke.js';
import GameDialog from '../GameDialog.jsx';

function Singer({lines}) {
  const [index,move]=useState(0);
  const [playing,play]=useState(false);
  const start=useRef(null);
  const position=useRef(0);
  const timed=lines[0].at!==null;
  const last=lines.length-1;
  function jump(i) {
    position.current=lines[i].at || 0;
    start.current=performance.now()-position.current;
    move(i);
  }
  useEffect(()=>{
    if (!playing) return;
    start.current=performance.now()-position.current;
    const timer=setInterval(()=>{
      position.current=performance.now()-start.current;
      const n=lines.findLastIndex(l=>l.at<=position.current);
      move(n);
      if (n===last) play(false);
    },100);
    return ()=>clearInterval(timer);
  },[playing,lines,last]);
  return <div className="sing-body">
    <div className="sing-meter"><span style={{width:100*(index+1)/lines.length+'%'}}/></div>
    <div className="sing-lines" key={index}>
      <p>{lines[index-1]?.text}</p>
      <strong aria-live="polite">{lines[index]?.text || '♪ ♪ ♪'}</strong>
      <p>{lines[index+1]?.text}</p>
    </div>
    <div className="sing-controls">
      <button className="secondary" aria-label="Volver al inicio" onClick={()=>{play(false);position.current=0;move(0);}}>↺</button>
      <button className="secondary" aria-label="Frase anterior" disabled={index<=0} onClick={()=>jump(index-1)}>↑</button>
      {timed && <button className="primary" aria-label={playing?'Pausar letra':'Iniciar letra'} onClick={()=>{
        if (!playing && index===last) {position.current=0;move(0);}
        play(!playing);
      }}>{playing?'Ⅱ':'▶'}</button>}
      <button className="secondary" aria-label="Frase siguiente" disabled={index===last} onClick={()=>jump(index+1)}>↓</button>
    </div>
    <small>{timed?'▶ Inicia la letra al empezar el audio. ':''}Usa ↑ ↓ para cambiar de frase.</small>
  </div>;
}

function Invite({id}) {
  const [src,set]=useState('');
  useEffect(()=>{
    let live=true;
    QRCode.toDataURL(guestLink(id,location.href),{width:512,margin:4,errorCorrectionLevel:'M'})
      .then(url=>{if(live)set(url);}).catch(()=>{if(live)set(null);});
    return ()=>{live=false;};
  },[id]);
  return <div className="sing-invite">
    {src?<img src={src} alt="QR para cantar en otro móvil"/>:<p role="status">{src===null?'No se pudo crear el QR.':'Preparando QR…'}</p>}
    <p>Escanea para ver la letra en otro móvil. El audio sigue en el reproductor original.</p>
  </div>;
}

function Lyrics({id,track,qr,cache,onUse}) {
  const [result,set]=useState(cache?.current);
  const [error,warn]=useState('');
  const [attempt,retry]=useState(0);
  const mark=useRef(onUse);
  mark.current=onUse;
  useEffect(()=>{
    if (result) return;
    const controller=new AbortController();
    let live=true;
    const timeout=setTimeout(()=>controller.abort(),15000);
    fetchLyrics(track,id,controller.signal).then(data=>{
      if (!live || (mark.current && !mark.current())) return;
      if (cache) cache.current=data;
      set(data);
    }).catch(e=>{
      if (live) warn(e.constructor===Error?e.message:'No se pudo cargar la letra. Comprueba tu conexión.');
    }).finally(()=>clearTimeout(timeout));
    return ()=>{live=false;clearTimeout(timeout);controller.abort();};
  },[attempt,track,id,cache,result]);
  return <div className="sing-stage">
    {result ? qr?<Invite id={result.id}/>:<Singer lines={result.lines}/> :
      <div className="sing-invite">
        <p role="status">{error || 'Buscando letra…'}</p>
        {error && <button className="secondary" onClick={()=>{warn('');retry(attempt+1);}}>Reintentar</button>}
      </div>}
    <small>Letra de LRCLIB · •••• Palabras ocultas</small>
  </div>;
}

export function GuestKaraoke({id}) {
  return <main className="sing-guest">
    <h1>Karaoke a ciegas</h1>
    <Lyrics id={id}/>
  </main>;
}

export function Karaoke({track,blocked,onUse}) {
  const dialog=useRef(null);
  const cache=useRef(null);
  const [mode,open]=useState(null);
  function show(value) {
    open(value);
    dialog.current.showModal();
  }
  return <>
    <div className="sing-icons">
      <button className="secondary" aria-label="Karaoke a ciegas" aria-haspopup="dialog" disabled={blocked} onClick={()=>show('local')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>
      </button>
      <button className="secondary" aria-label="QR de karaoke" aria-haspopup="dialog" disabled={blocked} onClick={()=>show('qr')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2h7v7H2zM15 2h7v7h-7zM2 15h7v7H2zM5 5h1v1H5zM18 5h1v1h-1zM5 18h1v1H5zM20 17v-5l-6 2v5"/><path d="M14 19a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0M20 17a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0"/></svg>
      </button>
    </div>
    <GameDialog dialogRef={dialog} title={mode==='qr'?'QR de karaoke':'Karaoke a ciegas'} onClose={()=>open(null)}>
      {mode && !blocked && <Lyrics track={track} qr={mode==='qr'} cache={cache} onUse={onUse}/>}
      {blocked && <p role="alert">La partida ha cambiado en otra ventana.</p>}
    </GameDialog>
  </>;
}
