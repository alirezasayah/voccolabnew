import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';
import { ConnectionGate } from './app/ConnectionGate';
import { AuthProvider } from './lib/auth';
import './styles/app.css';
import './styles/proto.css';
import './styles/phone.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><ConnectionGate><AuthProvider><App /></AuthProvider></ConnectionGate><div data-cc="build-tag" style={{ position: 'fixed', right: 8, bottom: 6, fontSize: 11, opacity: 0.6 }}>VOCCO Lab production app · build {__BUILD__}</div></BrowserRouter></React.StrictMode>
);
