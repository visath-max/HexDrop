import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

let cachedDb: Firestore | null | undefined;

export function getFirestoreDb(): Firestore | null {
  if (cachedDb !== undefined) {
    return cachedDb;
  }

  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;

  if (!apiKey || !projectId || !appId) {
    cachedDb = null;
    return null;
  }

  try {
    const app = getApps().length
      ? getApp()
      : initializeApp({
          apiKey,
          authDomain,
          projectId,
          storageBucket,
          messagingSenderId,
          appId
        });
    cachedDb = getFirestore(app);
    return cachedDb;
  } catch {
    cachedDb = null;
    return null;
  }
}
