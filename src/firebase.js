import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';

const emulators = import.meta.env.DEV && import.meta.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true';
const firebaseConfig = {
  apiKey: import.meta.env.REACT_APP_API_KEY || (emulators ? 'demo-key' : ''),
  authDomain: import.meta.env.REACT_APP_AUTH_DOMAIN || (emulators ? 'demo-apnaplatform.firebaseapp.com' : ''),
  databaseURL: import.meta.env.REACT_APP_DATABASE_URL || (emulators ? 'https://demo-apnaplatform-default-rtdb.firebaseio.com' : ''),
  projectId: import.meta.env.REACT_APP_PROJECT_ID || (emulators ? 'demo-apnaplatform' : ''),
  appId: import.meta.env.REACT_APP_APP_ID || (emulators ? '1:123456789:web:demo' : ''),
};

const app = Object.values(firebaseConfig).every(Boolean) ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const database = app ? getDatabase(app) : null;

if (emulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099');
  connectDatabaseEmulator(database, '127.0.0.1', 9000);
}
