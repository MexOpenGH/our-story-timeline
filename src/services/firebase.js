import { getApp, getApps, initializeApp } from 'firebase/app';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { doc, getDoc, getFirestore, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(config).every(Boolean);

let database;
let storage;
let sharedDocument;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  database = getFirestore(app);
  storage = getStorage(app);
  sharedDocument = doc(database, 'timelines', 'our-story');
}

export async function loadSharedTimeline() {
  if (!isFirebaseConfigured) return null;
  const snapshot = await getDoc(sharedDocument);
  return snapshot.exists() ? snapshot.data().state : null;
}

export function subscribeToSharedTimeline(onState, onError) {
  if (!isFirebaseConfigured) return () => {};
  return onSnapshot(
    sharedDocument,
    snapshot => onState(snapshot.exists() ? snapshot.data().state : null),
    onError,
  );
}

export async function saveSharedTimeline(state) {
  if (!isFirebaseConfigured) return;
  await setDoc(sharedDocument, { state, updatedAt: serverTimestamp() });
}

export async function uploadSharedMedia(blob, name) {
  if (!isFirebaseConfigured) throw new Error('Shared media storage is not configured.');
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'upload';
  const path = `timeline/${crypto.randomUUID()}-${safeName}`;
  const uploaded = await uploadBytes(ref(storage, path), blob, {
    contentType: blob.type,
  });
  return { path, url: await getDownloadURL(uploaded.ref) };
}

export async function getSharedMediaUrl(path) {
  if (!isFirebaseConfigured) throw new Error('Shared media storage is not configured.');
  return getDownloadURL(ref(storage, path));
}
