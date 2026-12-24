import '@qti3-editor/ui/tokens.css';
import '@qti3-editor/ui/shell.css';
import './app.css';
import './ix-overige.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ReloadBoundary } from './shell/ReloadBoundary';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root is missing from index.html');
}

createRoot(container).render(
  <StrictMode>
    <ReloadBoundary what="app">
      <App />
    </ReloadBoundary>
  </StrictMode>,
);
