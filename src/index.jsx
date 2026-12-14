import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { auth } from './firebase';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      {auth ? <App /> : (
        <main className="container py-5">
          <h1>ApnaPlatform setup required</h1>
          <p>Configure Firebase and restart the app.</p>
        </main>
      )}
    </BrowserRouter>
  </StrictMode>,
);
