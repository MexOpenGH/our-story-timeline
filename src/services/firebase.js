import { getApp, getApps, initializeApp } from 'firebase/app';
import { get, getDatabase, onValue, ref, serverTimestamp, set } from 'firebase/database';

const MAX_SHARED_MUSIC_BYTES = 24 * 1024 * 1024;
const MUSIC_DATA_CHUNK_LENGTH = 512 * 1024;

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
  if (file.size > MAX_SHARED_MUSIC_BYTES) throw new Error('Music files must be 24 MB or smaller to save in Realtime Database.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error('Could not read this music file.'));
    reader.onabort = () => reject(new Error('Reading this music file was cancelled.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const chunks = Math.ceil(dataUrl.length / MUSIC_DATA_CHUNK_LENGTH);
  const trackRef = ref(database, `musicLibrary/tracks/${id}`);
  try {
    for (let index = 0; index < chunks; index += 1) {
      await set(ref(database, `musicLibrary/tracks/${id}/chunks/${index}`), dataUrl.slice(
        index * MUSIC_DATA_CHUNK_LENGTH,
        (index + 1) * MUSIC_DATA_CHUNK_LENGTH,
      ));
    }
    await set(ref(database, `musicLibrary/tracks/${id}/metadata`), {
      id,
      name,
      contentType: file.type || 'audio/mpeg',
      size: file.size,
      chunkCount: chunks,
      storage: 'realtime-database',
      updatedAt: serverTimestamp(),
    });
    return { id, name, remote: true };
  } catch (error) {
    await Promise.all([
      set(trackRef, null),
    ]).catch(() => {});
    throw error;
  }
}

export async function loadSharedMusicTracks() {
  if (!sharedMusicTracks) return [];
  const snapshot = await get(sharedMusicTracks);
  if (!snapshot.exists()) return [];
  return Object.values(snapshot.val())
    .map(entry => entry?.metadata)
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
  const snapshot = await get(ref(database, `musicLibrary/tracks/${id}/chunks`));
  const chunks = snapshot.exists() ? snapshot.val() : null;
  if (!chunks || typeof chunks !== 'object') {
    const legacySnapshot = await get(ref(database, `musicLibrary/files/${id}`));
    return legacySnapshot.exists() && typeof legacySnapshot.val() === 'string' ? legacySnapshot.val() : null;
  }
  const ordered = Object.keys(chunks).sort((a, b) => Number(a) - Number(b));
  if (ordered.some((key, index) => Number(key) !== index)) {
    throw new Error('This shared music track is incomplete in Firebase.');
  }
  return ordered.map(key => chunks[key]).join('');
}

export async function deleteSharedMusicTrack(id) {
  if (!database || !sharedMusicTracks) throw new Error('Firebase Realtime Database is not configured.');
  await Promise.all([
    set(ref(database, `musicLibrary/tracks/${id}`), null),
    set(ref(database, `musicLibrary/files/${id}`), null),
  ]);
}
