import { useSyncExternalStore } from 'react';
import TimelineApp from './components/TimelineApp.jsx';
import { GuestKaraoke } from './components/game/Karaoke.jsx';
import { guestId } from './karaoke.js';

function subscribe(notify) {
  window.addEventListener('hashchange',notify);
  return ()=>window.removeEventListener('hashchange',notify);
}
export default function App() {
  const id=useSyncExternalStore(subscribe,()=>guestId(location.hash));
  return id===null?<TimelineApp/>:<GuestKaraoke key={id} id={id}/>;
}
