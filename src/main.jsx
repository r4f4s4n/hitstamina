import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);

import {registerServiceWorker} from './pwa.js';
registerServiceWorker();

import './layout.css';
import './timeline.css';

import './theme.css';

import './festival.css';

import './stages.css';

import './actions.css';

import './editorial.css';
