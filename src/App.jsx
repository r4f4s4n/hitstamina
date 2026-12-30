import { hostTrack } from './game.js';
import Host from './components/Host.jsx';
import GameScreen from './components/GameScreen.jsx';

export default function App() {
  const host = new URLSearchParams(window.location.search).get('host');
  return host ? <Host track={hostTrack(host)} /> : <GameScreen />;
}
