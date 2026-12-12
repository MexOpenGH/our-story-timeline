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
let sharedMusicTracks;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  database = getDatabase(app);
  sharedTimeline = ref(database, 'timeline');
  sharedMusicTracks = ref(database, 'musicLibrary/tracks');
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

export async function uploadSharedMusicTrack(id, file, name) {
  if (!sharedMusicTracks) throw new Error('Firebase Realtime Database is not configured.');
  if (file.size > 6 * 1024 * 1024) throw new Error('Music files must be 6 MB or smaller to save in Realtime Database.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error('Could not read this music file.'));
    reader.onabort = () => reject(new Error('Reading this music file was cancelled.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  await set(ref(database, `musicLibrary/files/${id}`), dataUrl);
  try {
    await set(ref(database, `musicLibrary/tracks/${id}`), {
      id,
      name,
      contentType: file.type || 'audio/mpeg',
      size: file.size,
      storage: 'realtime-database',
      updatedAt: serverTimestamp(),
    });
    return { id, name, remote: true };
  } catch (error) {
    await set(ref(database, `musicLibrary/files/${id}`), null).catch(() => {});
    throw error;
  }
}

export async function loadSharedMusicTracks() {
  if (!sharedMusicTracks) return [];
  const snapshot = await get(sharedMusicTracks);
  if (!snapshot.exists()) return [];
  return Object.values(snapshot.val())
    .filter(track => track && track.id && track.storage === 'realtime-database')
    .map(track => ({
      id: track.id,
      name: track.name || 'Untitled track',
      url: '',
      remote: true,
    }));
}

export async function loadSharedMusicFile(id) {
  if (!database) throw new Error('Firebase Realtime Database is not configured.');
  const snapshot = await get(ref(database, `musicLibrary/files/${id}`));
  return snapshot.exists() ? snapshot.val() : null;
}

export async function deleteSharedMusicTrack(id) {
  if (!database || !sharedMusicTracks) throw new Error('Firebase Realtime Database is not configured.');
  await Promise.all([
    set(ref(database, `musicLibrary/files/${id}`), null),
    set(ref(database, `musicLibrary/tracks/${id}`), null),
  ]);
}
