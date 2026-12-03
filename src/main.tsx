import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';

// NOTE: <HashRouter> lives in src/App.tsx, not here. Anything mounted in this
// file renders OUTSIDE the router, so a context provider (language, theme,
// analytics) mounted here that calls useSearchParams/useNavigate/useLocation
// throws "useX must be used within XProvider" on first paint. Put global
// providers inside <HashRouter> in src/App.tsx instead.

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
