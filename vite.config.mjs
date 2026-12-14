import express from 'express';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import registerLocalVideo from './server/local-video.cjs';

const firebaseFields = {
  apiKey: 'REACT_APP_API_KEY',
  authDomain: 'REACT_APP_AUTH_DOMAIN',
  databaseURL: 'REACT_APP_DATABASE_URL',
  projectId: 'REACT_APP_PROJECT_ID',
  appId: 'REACT_APP_APP_ID',
};

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  const emulators = env.REACT_APP_USE_FIREBASE_EMULATORS === 'true';
  const firebase = Object.fromEntries(
    Object.entries(firebaseFields).map(([field, variable]) => [field, env[variable]]),
  );

  if (command === 'build') {
    const missing = Object.entries(firebaseFields)
      .filter(([field]) => !firebase[field])
      .map(([, variable]) => variable);
    if (missing.length) throw new Error('Set Firebase web configuration before building: ' + missing.join(', '));
    if (emulators) throw new Error('Set REACT_APP_USE_FIREBASE_EMULATORS=false for a production build.');
  }

  return {
    envPrefix: 'REACT_APP_',
    server: { host: '127.0.0.1', port: 3000, strictPort: true },
    plugins: [
      react(),
      {
        name: 'apnaplatform-video',
        configureServer(server) {
          if (!emulators || env.REACT_APP_ZEGO_TOKEN_URL) return;
          const signaling = express();
          registerLocalVideo(signaling, firebase.databaseURL || 'https://demo-apnaplatform-default-rtdb.firebaseio.com');
          server.middlewares.use(signaling);
        },
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: '.firebase-config.json',
            source: JSON.stringify({ apiKey: firebase.apiKey, databaseURL: firebase.databaseURL }),
          });
        },
      },
    ],
    build: { outDir: 'build' },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
      env: { REACT_APP_USE_FIREBASE_EMULATORS: 'false', REACT_APP_ZEGO_TOKEN_URL: '' },
    },
  };
});
