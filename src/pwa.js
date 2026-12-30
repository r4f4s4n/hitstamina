import {useEffect,useRef,useState} from 'react';

let registrationPromise;
export function registerServiceWorker(){
  if(!import.meta.env.PROD||!('serviceWorker' in navigator))return Promise.resolve(null);
  if(!registrationPromise){
    registrationPromise=navigator.serviceWorker.register(new URL('sw.js',window.location.href),{updateViaCache:'none'})
      .catch(()=>{registrationPromise=undefined;return null;});
  }
  return registrationPromise;
}

export function usePwaStatus(){
  const [offline,setOffline]=useState(()=>!navigator.onLine);
  const [waiting,setWaiting]=useState(null);
  const [updating,setUpdating]=useState(false);
  const requested=useRef(false);
  const reloadTimeout=useRef(null);
  useEffect(()=>{
    let live=true,registration,installing,lastCheck=0;
    const sw=navigator.serviceWorker;
    function inspect(){
      if(live)setWaiting(sw?.controller&&registration?.waiting?registration.waiting:null);
    }
    function watchInstall(){
      installing?.removeEventListener('statechange',inspect);
      installing=registration?.installing;
      installing?.addEventListener('statechange',inspect);
      inspect();
    }
    function check(){
      if(registration&&navigator.onLine&&Date.now()-lastCheck>5*60_000){
        lastCheck=Date.now();
        registration.update().catch(()=>{});
      }
    }
    function network(){
      setOffline(!navigator.onLine);
      if(navigator.onLine)check();
    }
    function controller(){
      if(requested.current){
        clearTimeout(reloadTimeout.current);
        window.location.reload();
      }else inspect();
    }
    window.addEventListener('online',network);
    window.addEventListener('offline',network);
    document.addEventListener('visibilitychange',check);
    sw?.addEventListener('controllerchange',controller);
    registerServiceWorker().then(reg=>{
      if(!live||!reg)return;
      registration=reg;
      registration.addEventListener('updatefound',watchInstall);
      watchInstall();
      check();
    });
    return ()=>{
      live=false;
      window.removeEventListener('online',network);
      window.removeEventListener('offline',network);
      document.removeEventListener('visibilitychange',check);
      sw?.removeEventListener('controllerchange',controller);
      registration?.removeEventListener('updatefound',watchInstall);
      installing?.removeEventListener('statechange',inspect);
      clearTimeout(reloadTimeout.current);
    };
  },[]);
  function update(){
    if(!waiting||updating)return;
    requested.current=true;
    setUpdating(true);
    try{waiting.postMessage({type:'SKIP_WAITING'});}catch{requested.current=false;setUpdating(false);return;}
    // If activation is interrupted, keep the current usable screen.
    reloadTimeout.current=setTimeout(()=>{requested.current=false;setUpdating(false);},15_000);
  }
  return {offline,updateAvailable:Boolean(waiting),updating,update};
}
