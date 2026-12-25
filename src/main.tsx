import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';
import { ConnectionGate } from './app/ConnectionGate';
import { AuthProvider } from './lib/auth';
import './styles/app.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><ConnectionGate><AuthProvider><App /></AuthProvider></ConnectionGate></BrowserRouter></React.StrictMode>
);
