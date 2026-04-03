import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './taskpane.css';

/* global Office */

Office.onReady(() => {
  const container = document.getElementById('root');
  if (!container) {
    console.error('[CLM Add-in] Root element not found');
    return;
  }
  const root = createRoot(container);
  root.render(<App />);
});
