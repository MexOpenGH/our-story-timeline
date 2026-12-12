import { getApp, getApps, initializeApp } from 'firebase/app';
import { get, getDatabase, onValue, ref, serverTimestamp, set } from 'firebase/database';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(config).every(Boolean);

let database;
let sharedTimeline;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  database = getDatabase(app);
  sharedTimeline = ref(database, 'timeline');
}

export async function loadSharedTimeline() {
  if (!isFirebaseConfigured) return null;
  const snapshot = await get(sharedTimeline);
  return snapshot.exists() ? snapshot.val().state : null;
}

export function subscribeToSharedTimeline(onState, onError) {
  if (!isFirebaseConfigured) return () => {};
  return onValue(
    sharedTimeline,
    snapshot => onState(snapshot.exists() ? snapshot.val().state : null),
    onError,
  );
}

export async function saveSharedTimeline(state) {
  if (!isFirebaseConfigured) return;
  await set(sharedTimeline, {
    state,
    updatedAt: serverTimestamp(),
  });
}
