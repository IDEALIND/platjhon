import "server-only";
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

function getProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ""
  );
}

export function hasServiceAccountCredentials(): boolean {
  return Boolean(
    getProjectId() &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

export function isEmulatorAdminMode(): boolean {
  return Boolean(
    process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true"
  );
}

export function canVerifyAdminTokens(): boolean {
  return hasServiceAccountCredentials() || isEmulatorAdminMode();
}

function normalizePrivateKey(raw: string): string {
  let cleaned = raw.trim().replace(/^["']+|["']+$/g, "");
  // Converte \n ou \\n literais em quebras de linha reais
  cleaned = cleaned.replace(/\\+n/g, "\n").replace(/\r/g, "");

  const match = cleaned.match(
    /-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END ([A-Z ]+)-----/
  );
  if (!match) {
    return cleaned;
  }

  const headerType = match[1].trim();
  const base64Body = match[2].replace(/[^A-Za-z0-9+/=]/g, "");
  const wrappedLines = base64Body.match(/.{1,64}/g)?.join("\n") ?? base64Body;
  return `-----BEGIN ${headerType}-----\n${wrappedLines}\n-----END ${headerType}-----\n`;
}

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = getProjectId();
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID não configurado no servidor.");
  }

  // Em emuladores locais, garante as variáveis antes do initializeApp
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" &&
    !process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
  }
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" &&
    !process.env.FIRESTORE_EMULATOR_HOST
  ) {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
  }

  if (hasServiceAccountCredentials()) {
    const cleanPrivateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY!);
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL!.trim(),
        privateKey: cleanPrivateKey,
      }),
      projectId,
    });
  }

  return initializeApp({ projectId });
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
