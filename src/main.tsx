import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { getAppSignature } from './utils/device';
import './index.css';

const signature = getAppSignature();
if (typeof document !== 'undefined') {
  document.documentElement.dataset.hexdropOrigin = signature;
}
if (typeof console !== 'undefined') {
  console.info(
    `%c HexDrop %c ${signature}`,
    'background:#D4774E;color:#fff;font-weight:700;padding:2px 6px;border-radius:4px;',
    'color:#9BACA5;font-weight:500;'
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
