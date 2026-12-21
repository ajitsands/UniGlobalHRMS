import React from 'react';
import ReactDOM from 'react-dom/client';
import '@controls/tokens/theme.css';
import App from './App';
import { installJwtFetchInterceptor } from './services/authToken';

installJwtFetchInterceptor();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
