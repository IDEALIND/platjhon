import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
  type AppCheck,
} from "firebase/app-check";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import {
  connectFunctionsEmulator,
  getFunctions,
  type Functions,
} from "firebase/functions";
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from "firebase/storage";
import {
  firebaseAppCheckDebugToken,
  firebaseClientConfig,
  firebaseRecaptchaSiteKey,
  isFirebaseClientConfigured,
  useFirebaseEmulators,
} from "@/lib/firebase/config";

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let functionsInstance: Functions | null = null;
let appCheckInstance: AppCheck | null = null;

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;
let storageEmulatorConnected = false;
let functionsEmulatorConnected = false;

export function getFirebaseApp(): FirebaseApp {
  if (appInstance) return appInstance;
  if (getApps().length > 0) {
    appInstance = getApp();
    return appInstance;
  }

  if (!isFirebaseClientConfigured()) {
    throw new Error(
      "Configuração do Firebase Web SDK ausente. Verifique as variáveis NEXT_PUBLIC_FIREBASE_*."
    );
  }

  appInstance = initializeApp(firebaseClientConfig);
  return appInstance;
}

export function initAppCheckClient(): AppCheck | null {
  if (typeof window === "undefined") return null;
  if (appCheckInstance) return appCheckInstance;
  if (!firebaseRecaptchaSiteKey) return null;

  if (process.env.NODE_ENV !== "production" && firebaseAppCheckDebugToken) {
    (
      window as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN =
      firebaseAppCheckDebugToken === "true" ? true : firebaseAppCheckDebugToken;
  }

  appCheckInstance = initializeAppCheck(getFirebaseApp(), {
    provider: new ReCaptchaV3Provider(firebaseRecaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });

  return appCheckInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }

  if (
    typeof window !== "undefined" &&
    useFirebaseEmulators &&
    !authEmulatorConnected
  ) {
    connectAuthEmulator(authInstance, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    authEmulatorConnected = true;
  }

  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    dbInstance = getFirestore(getFirebaseApp());
  }

  if (
    typeof window !== "undefined" &&
    useFirebaseEmulators &&
    !firestoreEmulatorConnected
  ) {
    connectFirestoreEmulator(dbInstance, "127.0.0.1", 8080);
    firestoreEmulatorConnected = true;
  }

  return dbInstance;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!storageInstance) {
    storageInstance = getStorage(getFirebaseApp());
  }

  if (
    typeof window !== "undefined" &&
    useFirebaseEmulators &&
    !storageEmulatorConnected
  ) {
    connectStorageEmulator(storageInstance, "127.0.0.1", 9199);
    storageEmulatorConnected = true;
  }

  return storageInstance;
}

export function getFirebaseFunctions(): Functions {
  if (!functionsInstance) {
    functionsInstance = getFunctions(getFirebaseApp(), "southamerica-east1");
  }

  if (
    typeof window !== "undefined" &&
    useFirebaseEmulators &&
    !functionsEmulatorConnected
  ) {
    connectFunctionsEmulator(functionsInstance, "127.0.0.1", 5001);
    functionsEmulatorConnected = true;
  }

  return functionsInstance;
}
