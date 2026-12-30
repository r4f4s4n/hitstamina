import { useEffect, useState } from 'react';
import { LARGE_TEXT_KEY, readLargeText, saveLargeText } from './display.js';
import TimelineApp from './components/TimelineApp.jsx';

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
  return <TimelineApp largeText={largeText} onToggleText={toggle} />;
}
