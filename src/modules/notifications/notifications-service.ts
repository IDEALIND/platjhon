import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFirebaseApp, getFirebaseDb } from "@/lib/firebase/client";
import { isFirebaseClientConfigured } from "@/lib/firebase/config";
import type {
  NotificationPreferencesRecord,
  NotificationRecord,
} from "@/types/videos-notifications";

export async function fetchUserNotifications(params: {
  orgId: string;
  userId: string;
}): Promise<NotificationRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "notifications"),
      where("organizationId", "==", params.orgId),
      where("userId", "==", params.userId),
      orderBy("createdAt", "desc"),
      limit(30)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<NotificationRecord, "id">),
  }));
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "notifications", notificationId), {
    read: true,
    readAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchNotificationPreferences(params: {
  userId: string;
}): Promise<NotificationPreferencesRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "notificationPreferences", params.userId));
  if (!snap.exists()) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<NotificationPreferencesRecord, "id">),
  };
}

export async function saveNotificationPreferences(params: {
  orgId: string;
  userId: string;
  isNew: boolean;
  values: {
    emailEnabled: boolean;
    pushEnabled: boolean;
    inAppEnabled: boolean;
    appointmentReminders: boolean;
    taskReminders: boolean;
    videoFeedbackAlerts: boolean;
    reviewAlerts: boolean;
  };
}): Promise<void> {
  const db = getFirebaseDb();
  const refDoc = doc(db, "notificationPreferences", params.userId);
  const payload = {
    organizationId: params.orgId,
    userId: params.userId,
    emailEnabled: params.values.emailEnabled,
    pushEnabled: params.values.pushEnabled,
    inAppEnabled: params.values.inAppEnabled,
    appointmentReminders: params.values.appointmentReminders,
    taskReminders: params.values.taskReminders,
    videoFeedbackAlerts: params.values.videoFeedbackAlerts,
    reviewAlerts: params.values.reviewAlerts,
    updatedAt: serverTimestamp(),
  };

  if (params.isNew) {
    await setDoc(refDoc, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } else {
    await updateDoc(refDoc, payload);
  }
}

export async function registerWebPushDevice(params: {
  orgId: string;
  userId: string;
}): Promise<{ ok: boolean; message: string }> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return {
      ok: false,
      message: "Este navegador não suporta notificações push Web.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      message: "Permissão de notificações não foi concedida no navegador.",
    };
  }

  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey || !("serviceWorker" in navigator)) {
    return {
      ok: true,
      message:
        "Permissão concedida no navegador; alertas internos em tempo real estão ativos.",
    };
  }

  try {
    const registration = await navigator.serviceWorker.register(
      "/firebase-messaging-sw.js"
    );
    const { getMessaging, getToken, isSupported } = await import(
      "firebase/messaging"
    );
    if (!(await isSupported())) {
      return {
        ok: true,
        message: "Alertas internos ativos; navegador atual sem suporte a FCM.",
      };
    }

    const messaging = getMessaging(getFirebaseApp());
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });
    if (!token) {
      return {
        ok: false,
        message: "Não foi possível obter token FCM deste dispositivo.",
      };
    }

    const db = getFirebaseDb();
    const subId = `${params.userId}_web_${token.slice(-16).replace(/[^a-zA-Z0-9]/g, "")}`;
    await setDoc(doc(db, "pushSubscriptions", subId), {
      organizationId: params.orgId,
      userId: params.userId,
      token,
      platform: "web",
      userAgent: navigator.userAgent.slice(0, 380),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      message: "Dispositivo registrado para receber notificações push.",
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "Falha ao registrar notificações push.",
    };
  }
}

export function subscribeUserUnreadNotificationCount(params: {
  orgId: string | null;
  userId: string | null;
  onCount: (count: number) => void;
}): () => void {
  if (!isFirebaseClientConfigured() || !params.orgId || !params.userId) {
    return () => {};
  }

  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, "notifications"),
      where("organizationId", "==", params.orgId),
      where("userId", "==", params.userId),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const unread = snap.docs.filter((d) => !d.data().read).length;
        params.onCount(unread);
      },
      () => {
        // Ignora erro transitório antes do token estar pronto
      }
    );
  } catch {
    return () => {};
  }
}
