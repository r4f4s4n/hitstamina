import { useEffect, useState } from 'react';
import { hostTrack } from './game.js';
import { LARGE_TEXT_KEY, readLargeText, saveLargeText } from './display.js';
import Host from './components/Host.jsx';
import GameScreen from './components/GameScreen.jsx';

export default function App() {
  const [largeText, setLargeText] = useState(() => {
    try {
      return readLargeText(window.localStorage);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    function changed(event) {
      if (event.key === LARGE_TEXT_KEY) setLargeText(event.newValue === 'true');
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function toggle() {
    const next = !largeText;
    try {
      saveLargeText(window.localStorage, next);
    } catch {}
    setLargeText(next);
  }
  const host = new URLSearchParams(window.location.search).get('host');
  return host ? (
    <Host track={hostTrack(host)} largeText={largeText} onToggleText={toggle} />
  ) : (
    <GameScreen largeText={largeText} onToggleText={toggle} />
  );
}
