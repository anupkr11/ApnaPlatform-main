import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';
const firebaseConfig = {
  apiKey: process.env.REACT_APP_API_KEY || "AIzaSyC2YCya7SfrR74uyiAc05dRbl5UCkPwKVw",
  authDomain: process.env.REACT_APP_AUTH_DOMAIN || "test-8f42a.firebaseapp.com",
  databaseURL: process.env.REACT_APP_DATABASE_URL || "https://test-8f42a-default-rtdb.firebaseio.com",
  projectId: process.env.REACT_APP_PROJECT_ID || "test-8f42a",
  storageBucket: process.env.REACT_APP_STORAGE_BUCKET || "test-8f42a.appspot.com",
  messagingSenderId: process.env.REACT_APP_MESSAGING_SENDER_ID || "264366395515",
  appId: process.env.REACT_APP_APP_ID || "1:264366395515:web:87e9e01551031a7f2652de",
  measurementId: process.env.REACT_APP_MEASUREMENT_ID || "G-5X2P23SSE3"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const database = getDatabase(app);

if (process.env.NODE_ENV === 'development' && process.env.REACT_APP_USE_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099');
  connectDatabaseEmulator(database, '127.0.0.1', 9000);
}