import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { registerServiceWorker } from './pwa.js';

// Styles are intentionally ordered from foundations to the active theme.
// See docs/styles.md before changing cascade order or specificity.
import './styles/base.css';
import './styles/shared-layout.css';
import './styles/timeline-base.css';
import './styles/timeline-theme.css';
import './styles/festival.css';
import './styles/stages.css';
import './styles/actions.css';
import './styles/night.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

registerServiceWorker();
