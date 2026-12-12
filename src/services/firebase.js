import { getApp, getApps, initializeApp } from 'firebase/app';
import { get, getDatabase, onValue, ref, serverTimestamp, set } from 'firebase/database';
import { deleteObject, getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const { storageBucket, ...databaseConfig } = config;
export const isFirebaseConfigured = Object.values(databaseConfig).every(Boolean);
export const isFirebaseStorageConfigured = isFirebaseConfigured && Boolean(storageBucket);

let database;
let sharedTimeline;
let storage;
let sharedMusicTracks;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  database = getDatabase(app);
  sharedTimeline = ref(database, 'timeline');
  sharedMusicTracks = ref(database, 'musicLibrary/tracks');
  if (isFirebaseStorageConfigured) storage = getStorage(app, `gs://${config.storageBucket}`);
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
  if (!storage || !sharedMusicTracks) throw new Error('Firebase Storage is not configured.');
  const path = `music/${id}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file, { contentType: file.type || 'audio/mpeg' });
  try {
    await set(ref(database, `musicLibrary/tracks/${id}`), { id, name, path });
    return { id, name, path, url: await getDownloadURL(fileRef) };
  } catch (error) {
    await deleteObject(fileRef).catch(() => {});
    throw error;
  }
}

export async function loadSharedMusicTracks() {
  if (!storage || !sharedMusicTracks) return [];
  const snapshot = await get(sharedMusicTracks);
  if (!snapshot.exists()) return [];
  const tracks = Object.values(snapshot.val()).filter(track => track && track.id && track.path);
  const results = await Promise.allSettled(tracks.map(async track => ({
      id: track.id,
      name: track.name || 'Untitled track',
      path: track.path,
      url: await getDownloadURL(storageRef(storage, track.path)),
      remote: true,
    })));
  return results.filter(result => result.status === 'fulfilled').map(result => result.value);
}

export async function deleteSharedMusicTrack(id, path) {
  if (!storage || !sharedMusicTracks) throw new Error('Firebase Storage is not configured.');
  await deleteObject(storageRef(storage, path));
  await set(ref(database, `musicLibrary/tracks/${id}`), null);
}
