import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerServiceWorker } from './pwa.js';

// Styles are intentionally ordered from foundations to the active theme.
// Keep this order until a cascade refactor has passed the visual comparison.
import './index.css';
import './layout.css';
import './timeline.css';
import './theme.css';
import './festival.css';
import './stages.css';
import './actions.css';
import './night.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

registerServiceWorker();
