import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  onDocumentCreated,
  onDocumentUpdated,
  onDocumentWritten,
} from "firebase-functions/v2/firestore";

initializeApp();

const auth = getAuth();
const db = getFirestore();

type AppRole = "owner" | "trainer" | "tutor";

function sanitizeSlug(input: string): string {
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  return base || "jhon-dog-trainer";
}

/**
 * Inicializa a primeira organização do proprietário e aplica custom claims no servidor.
 * Impede re-execução caso o usuário já pertença a alguma organização ativa.
 */
export const bootstrapOrganization = onCall({ region: "southamerica-east1" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação obrigatória.");
  }

  const uid = request.auth.uid;
  const email = (request.auth.token.email ?? "").trim().toLowerCase();
  const displayName =
    typeof request.data?.ownerName === "string" && request.data.ownerName.trim().length >= 2
      ? request.data.ownerName.trim().slice(0, 120)
      : (request.auth.token.name ?? "Proprietário");
  const orgName =
    typeof request.data?.organizationName === "string" && request.data.organizationName.trim().length >= 2
      ? request.data.organizationName.trim().slice(0, 120)
      : "JHON DOG TRAINER";

  const existingMembership = await db
    .collection("organizationMembers")
    .where("userId", "==", uid)
    .limit(1)
    .get();

  if (!existingMembership.empty) {
    const member = existingMembership.docs[0].data();
    await auth.setCustomUserClaims(uid, {
      orgId: member.organizationId,
      role: member.role,
      memberId: existingMembership.docs[0].id,
      ...(member.tutorId ? { tutorId: member.tutorId } : {}),
    });

    return {
      alreadyInitialized: true,
      orgId: member.organizationId as string,
      role: member.role as AppRole,
    };
  }

  const existingOrgs = await db.collection("organizations").limit(1).get();
  if (!existingOrgs.empty) {
    throw new HttpsError(
      "permission-denied",
      "A plataforma já foi inicializada por um proprietário."
    );
  }

  const orgRef = db.collection("organizations").doc();
  const orgId = orgRef.id;
  const memberId = `${orgId}_${uid}`;
  const now = FieldValue.serverTimestamp();

  const batch = db.batch();

  batch.set(orgRef, {
    name: orgName,
    slug: `${sanitizeSlug(orgName)}-${orgId.slice(0, 6).toLowerCase()}`,
    ownerUid: uid,
    timezone: "America/Recife",
    status: "active",
    plan: "starter",
    email,
    phone: "",
    whatsapp: "",
    bookingSettings: {
      slotDurationMinutes: 60,
      bufferMinutes: 15,
      maxAdvanceDays: 60,
      minNoticeHours: 4,
      allowTutorRequest: true,
      autoConfirm: false,
      workingDays: [1, 2, 3, 4, 5],
    },
    notificationSettings: {
      emailReminders: true,
      pushReminders: true,
      reminderHoursBefore: 24,
    },
    createdAt: now,
    updatedAt: now,
  });

  batch.set(
    db.collection("profiles").doc(uid),
    {
      displayName,
      email,
      phone: "",
      photoUrl: null,
      defaultOrganizationId: orgId,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  batch.set(db.collection("organizationMembers").doc(memberId), {
    organizationId: orgId,
    userId: uid,
    role: "owner",
    status: "active",
    permissions: ["*"],
    createdAt: now,
    updatedAt: now,
  });

  batch.set(db.collection("auditLogs").doc(), {
    organizationId: orgId,
    actorUid: uid,
    actorRole: "owner",
    action: "organization.bootstrapped",
    targetCollection: "organizations",
    targetId: orgId,
    metadata: { orgName },
    createdAt: now,
  });

  await batch.commit();

  await auth.setCustomUserClaims(uid, {
    orgId,
    role: "owner",
    memberId,
  });

  return {
    alreadyInitialized: false,
    orgId,
    role: "owner" as AppRole,
  };
});

/**
 * Sincroniza as custom claims oficiais do usuário a partir da collection organizationMembers.
 */
export const syncSessionClaims = onCall({ region: "southamerica-east1" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Autenticação obrigatória.");
  }

  const uid = request.auth.uid;
  const memberships = await db
    .collection("organizationMembers")
    .where("userId", "==", uid)
    .where("status", "==", "active")
    .limit(1)
    .get();

  if (memberships.empty) {
    throw new HttpsError("permission-denied", "Nenhum vínculo ativo encontrado para esta conta.");
  }

  const memberDoc = memberships.docs[0];
  const member = memberDoc.data();

  const claims: Record<string, string> = {
    orgId: String(member.organizationId),
    role: String(member.role),
    memberId: memberDoc.id,
  };

  if (member.role === "tutor" && typeof member.tutorId === "string" && member.tutorId) {
    claims.tutorId = member.tutorId;
  }

  await auth.setCustomUserClaims(uid, claims);

  if (member.role === "owner") {
    const orgRef = db.collection("organizations").doc(claims.orgId);
    const orgSnap = await orgRef.get();
    const orgData = orgSnap.data();
    if (orgSnap.exists && orgData && "contact" in orgData) {
      const legacyContact = (orgData.contact ?? {}) as Record<string, unknown>;
      await orgRef.update({
        email: typeof orgData.email === "string" ? orgData.email : (legacyContact.email ?? ""),
        phone: typeof orgData.phone === "string" ? orgData.phone : (legacyContact.phone ?? ""),
        whatsapp:
          typeof orgData.whatsapp === "string"
            ? orgData.whatsapp
            : (legacyContact.whatsapp ?? ""),
        contact: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  return claims;
});

/**
 * Provisiona acesso individual de Tutor ou Adestrador sem substituir a sessão do administrador.
 */
export const provisionOrganizationUser = onCall(
  { region: "southamerica-east1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Autenticação obrigatória.");
    }

    const callerRole = request.auth.token.role;
    const callerOrgId = request.auth.token.orgId;
    if (typeof callerOrgId !== "string" || !callerOrgId) {
      throw new HttpsError("permission-denied", "Organização não identificada no token.");
    }

    const targetRole = request.data?.role as AppRole;
    if (targetRole !== "tutor" && targetRole !== "trainer") {
      throw new HttpsError("invalid-argument", "Perfil inválido. Permitido apenas tutor ou trainer.");
    }
    if (targetRole === "trainer" && callerRole !== "owner") {
      throw new HttpsError("permission-denied", "Apenas o proprietário pode adicionar adestradores.");
    }
    if (targetRole === "tutor" && callerRole !== "owner" && callerRole !== "trainer") {
      throw new HttpsError("permission-denied", "Permissão insuficiente para provisionar tutor.");
    }

    const email =
      typeof request.data?.email === "string" ? request.data.email.trim().toLowerCase() : "";
    const displayName =
      typeof request.data?.displayName === "string" ? request.data.displayName.trim() : "";
    const temporaryPassword =
      typeof request.data?.temporaryPassword === "string"
        ? request.data.temporaryPassword
        : undefined;
    const tutorId =
      typeof request.data?.tutorId === "string" ? request.data.tutorId.trim() : undefined;

    if (!email || !email.includes("@")) {
      throw new HttpsError("invalid-argument", "E-mail inválido.");
    }
    if (displayName.length < 2 || displayName.length > 120) {
      throw new HttpsError("invalid-argument", "Nome completo inválido.");
    }
    if (targetRole === "tutor" && !tutorId) {
      throw new HttpsError("invalid-argument", "tutorId é obrigatório para acesso de tutor.");
    }

    if (tutorId) {
      const tutorSnap = await db.collection("tutors").doc(tutorId).get();
      if (!tutorSnap.exists || tutorSnap.data()?.organizationId !== callerOrgId) {
        throw new HttpsError("not-found", "Registro do tutor não encontrado nesta organização.");
      }
    }

    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(email);
    } catch {
      userRecord = await auth.createUser({
        email,
        displayName,
        ...(temporaryPassword && temporaryPassword.length >= 6
          ? { password: temporaryPassword }
          : {}),
      });
    }

    const memberId = `${callerOrgId}_${userRecord.uid}`;
    const claims: Record<string, string> = {
      orgId: callerOrgId,
      role: targetRole,
      memberId,
    };
    if (targetRole === "tutor" && tutorId) {
      claims.tutorId = tutorId;
    }

    await auth.setCustomUserClaims(userRecord.uid, claims);

    const now = FieldValue.serverTimestamp();
    const batch = db.batch();

    batch.set(
      db.collection("profiles").doc(userRecord.uid),
      {
        displayName,
        email,
        phone: "",
        photoUrl: null,
        defaultOrganizationId: callerOrgId,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    batch.set(
      db.collection("organizationMembers").doc(memberId),
      {
        organizationId: callerOrgId,
        userId: userRecord.uid,
        role: targetRole,
        status: "active",
        ...(tutorId ? { tutorId } : {}),
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    if (targetRole === "tutor" && tutorId) {
      batch.update(db.collection("tutors").doc(tutorId), {
        userId: userRecord.uid,
        status: "active",
        updatedAt: now,
      });
    }

    batch.set(db.collection("auditLogs").doc(), {
      organizationId: callerOrgId,
      actorUid: request.auth.uid,
      actorRole: callerRole,
      action: "user.provisioned",
      targetCollection: "organizationMembers",
      targetId: memberId,
      metadata: { targetRole, tutorId: tutorId ?? null },
      createdAt: now,
    });

    await batch.commit();

    return {
      uid: userRecord.uid,
      memberId,
      role: targetRole,
      orgId: callerOrgId,
    };
  }
);

/**
 * Sincroniza progresso real de `planExercises` e `trainingPlans` quando um tutor
 * ou adestrador registra uma execução em `exerciseCompletions`.
 */
export const syncExerciseCompletionProgress = onDocumentCreated(
  {
    document: "exerciseCompletions/{completionId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const completion = event.data?.data();
    if (!completion) return;

    const orgId = typeof completion.organizationId === "string" ? completion.organizationId : "";
    const planId = typeof completion.planId === "string" ? completion.planId : "";
    const planExerciseId =
      typeof completion.planExerciseId === "string" ? completion.planExerciseId : "";

    if (!orgId || !planId || !planExerciseId) return;

    const [completionsSnap, planExercisesSnap] = await Promise.all([
      db
        .collection("exerciseCompletions")
        .where("organizationId", "==", orgId)
        .where("planId", "==", planId)
        .get(),
      db
        .collection("planExercises")
        .where("organizationId", "==", orgId)
        .where("planId", "==", planId)
        .get(),
    ]);

    const countsByItem = new Map<string, number>();
    for (const docSnap of completionsSnap.docs) {
      const itemId = docSnap.get("planExerciseId");
      if (typeof itemId === "string" && itemId.length > 0) {
        countsByItem.set(itemId, (countsByItem.get(itemId) ?? 0) + 1);
      }
    }

    const batch = db.batch();
    let totalExercises = 0;
    let completedExercises = 0;
    let ratioSum = 0;

    for (const itemSnap of planExercisesSnap.docs) {
      const data = itemSnap.data();
      const status = typeof data.status === "string" ? data.status : "pending";
      if (status === "archived") continue;

      totalExercises += 1;
      const recordedCount = countsByItem.get(itemSnap.id) ?? 0;
      const targetReps =
        typeof data.targetReps === "number" && data.targetReps >= 1 ? data.targetReps : 1;

      const isMastered = status === "mastered" || recordedCount >= targetReps;
      const itemRatio = isMastered ? 1 : Math.min(1, recordedCount / targetReps);
      ratioSum += itemRatio;
      if (isMastered) {
        completedExercises += 1;
      }

      if (itemSnap.id === planExerciseId) {
        const nextStatus = isMastered
          ? "mastered"
          : recordedCount > 0
          ? "in_progress"
          : status;
        batch.update(itemSnap.ref, {
          completedReps: recordedCount,
          status: nextStatus,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const progressPercent =
      totalExercises === 0 ? 0 : Math.min(100, Math.round((ratioSum / totalExercises) * 100));

    batch.update(db.collection("trainingPlans").doc(planId), {
      totalExercises,
      completedExercises,
      progressPercent,
      updatedAt: FieldValue.serverTimestamp(),
    });

    await batch.commit();
  }
);

function toRecifeDateStrServer(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Recife",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

/**
 * Confirma agendamento de forma transacional gravando `slotLocks/{appointmentId}`
 * e bloqueando dupla reserva (inclusive sobreposições parciais e datas bloqueadas).
 */
export const confirmAppointment = onCall(
  { region: "southamerica-east1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Autenticação obrigatória.");
    }

    const callerOrgId =
      typeof request.auth.token.orgId === "string" ? request.auth.token.orgId : "";
    const callerRole =
      typeof request.auth.token.role === "string" ? request.auth.token.role : "";
    if (!callerOrgId || (callerRole !== "owner" && callerRole !== "trainer")) {
      throw new HttpsError(
        "permission-denied",
        "Apenas administrador ou adestrador podem confirmar agendamentos."
      );
    }

    const appointmentId =
      typeof request.data?.appointmentId === "string"
        ? request.data.appointmentId.trim()
        : "";
    if (!appointmentId) {
      throw new HttpsError("invalid-argument", "appointmentId obrigatório.");
    }

    const optionalTrainerUid =
      typeof request.data?.trainerUid === "string" && request.data.trainerUid.trim()
        ? request.data.trainerUid.trim().slice(0, 128)
        : null;
    const meetingUrl =
      typeof request.data?.meetingUrl === "string" &&
      /^https?:\/\/.+/.test(request.data.meetingUrl.trim())
        ? request.data.meetingUrl.trim().slice(0, 1000)
        : undefined;
    const locationNotes =
      typeof request.data?.locationNotes === "string"
        ? request.data.locationNotes.trim().slice(0, 500) || null
        : undefined;
    const staffNotes =
      typeof request.data?.staffNotes === "string"
        ? request.data.staffNotes.trim().slice(0, 2000) || null
        : undefined;

    const apptRef = db.collection("appointments").doc(appointmentId);
    const lockRef = db.collection("slotLocks").doc(appointmentId);

    const txResult = await db.runTransaction(async (tx) => {
      const apptSnap = await tx.get(apptRef);
      if (!apptSnap.exists) {
        throw new HttpsError("not-found", "Agendamento não encontrado.");
      }

      const appt = apptSnap.data()!;
      if (appt.organizationId !== callerOrgId) {
        throw new HttpsError(
          "permission-denied",
          "Agendamento pertence a outra organização."
        );
      }

      if (appt.status !== "pending" && appt.status !== "reschedule_requested") {
        throw new HttpsError(
          "failed-precondition",
          `Agendamento no estado '${String(appt.status)}' não pode ser confirmado.`
        );
      }

      const startAt = appt.startAt as Timestamp;
      const endAt = appt.endAt as Timestamp;
      if (!(startAt instanceof Timestamp) || !(endAt instanceof Timestamp)) {
        throw new HttpsError("invalid-argument", "Horário do agendamento inválido.");
      }
      const startMs = startAt.toMillis();
      const endMs = endAt.toMillis();
      if (endMs <= startMs) {
        throw new HttpsError("invalid-argument", "Término deve ser após início.");
      }

      const trainerUid =
        optionalTrainerUid ??
        (typeof appt.trainerUid === "string" && appt.trainerUid.trim()
          ? appt.trainerUid.trim()
          : callerOrgId);

      // 1. Verifica bloqueios de agenda no dia/horário
      const blockedSnap = await tx.get(
        db
          .collection("blockedDates")
          .where("organizationId", "==", callerOrgId)
      );
      const apptDateRecife = toRecifeDateStrServer(startAt.toDate());
      for (const bDoc of blockedSnap.docs) {
        const b = bDoc.data();
        if (b.allDay && b.date === apptDateRecife) {
          throw new HttpsError(
            "failed-precondition",
            "Esta data está bloqueada na agenda."
          );
        }
        if (
          !b.allDay &&
          b.startAt instanceof Timestamp &&
          b.endAt instanceof Timestamp &&
          b.startAt.toMillis() < endMs &&
          b.endAt.toMillis() > startMs
        ) {
          throw new HttpsError(
            "failed-precondition",
            "Este horário coincide com um bloqueio de agenda."
          );
        }
      }

      // 2. Verifica travas existentes sobrepostas para evitar dupla reserva
      const locksSnap = await tx.get(
        db
          .collection("slotLocks")
          .where("organizationId", "==", callerOrgId)
          .where("trainerUid", "==", trainerUid)
          .where("startAt", "<", endAt)
      );

      for (const lDoc of locksSnap.docs) {
        if (lDoc.id === lockRef.id) continue;
        const lock = lDoc.data();
        const lockEnd = lock.endAt as Timestamp;
        if (!(lockEnd instanceof Timestamp) || lockEnd.toMillis() <= startMs) {
          continue;
        }
        const conflictApptId =
          typeof lock.appointmentId === "string" ? lock.appointmentId : "";
        if (conflictApptId) {
          const conflictSnap = await tx.get(
            db.collection("appointments").doc(conflictApptId)
          );
          if (conflictSnap.exists && conflictSnap.get("status") === "confirmed") {
            throw new HttpsError(
              "already-exists",
              "Conflito de horário: já existe outro atendimento confirmado nesta faixa."
            );
          }
        }
        tx.delete(lDoc.ref);
      }

      const now = FieldValue.serverTimestamp();
      tx.set(lockRef, {
        organizationId: callerOrgId,
        trainerUid,
        appointmentId,
        startAt,
        endAt,
        createdAt: now,
      });

      const apptPatch: Record<string, unknown> = {
        status: "confirmed",
        slotLockId: lockRef.id,
        trainerUid,
        updatedAt: now,
      };
      if (meetingUrl !== undefined) apptPatch.meetingUrl = meetingUrl;
      if (locationNotes !== undefined) apptPatch.locationNotes = locationNotes;
      if (staffNotes !== undefined) apptPatch.staffNotes = staffNotes;

      tx.update(apptRef, apptPatch);
      tx.set(db.collection("auditLogs").doc(), {
        organizationId: callerOrgId,
        actorUid: request.auth!.uid,
        actorRole: callerRole,
        action: "appointment.confirmed",
        targetCollection: "appointments",
        targetId: appointmentId,
        metadata: { trainerUid, slotLockId: lockRef.id },
        createdAt: now,
      });

      return { appointmentId, slotLockId: lockRef.id, status: "confirmed" };
    });

    return txResult;
  }
);

/**
 * Libera automaticamente o `slotLocks/{lockId}` quando um agendamento confirmado
 * é cancelado, reagendado, recusado ou concluído.
 */
export const syncAppointmentSlotLock = onDocumentUpdated(
  {
    document: "appointments/{appointmentId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    if (before.status === "confirmed" && after.status !== "confirmed") {
      const lockId =
        typeof before.slotLockId === "string" && before.slotLockId.length > 0
          ? before.slotLockId
          : event.params.appointmentId;
      await db.collection("slotLocks").doc(lockId).delete();
      if (after.slotLockId) {
        await event.data!.after.ref.update({ slotLockId: null });
      }
    }
  }
);

type PreferenceCategory =
  | "appointmentReminders"
  | "taskReminders"
  | "videoFeedbackAlerts"
  | "reviewAlerts";

async function listActiveStaffUserIds(orgId: string): Promise<string[]> {
  const snap = await db
    .collection("organizationMembers")
    .where("organizationId", "==", orgId)
    .where("status", "==", "active")
    .get();

  const ids = new Set<string>();
  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (
      (data.role === "owner" || data.role === "trainer") &&
      typeof data.userId === "string" &&
      data.userId.length > 0
    ) {
      ids.add(data.userId);
    }
  }
  return Array.from(ids);
}

async function getTutorLinkedUserId(tutorId?: string | null): Promise<string | null> {
  if (!tutorId) return null;
  const tutorSnap = await db.collection("tutors").doc(tutorId).get();
  if (!tutorSnap.exists) return null;
  const uid = tutorSnap.data()?.userId;
  return typeof uid === "string" && uid.length > 0 ? uid : null;
}

async function dispatchUserNotification(params: {
  orgId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  entityType: string;
  entityId: string;
  category: PreferenceCategory;
}): Promise<void> {
  const prefSnap = await db.collection("notificationPreferences").doc(params.userId).get();
  const pref = prefSnap.exists ? prefSnap.data() : null;

  if (pref && pref[params.category] === false) {
    return;
  }

  const now = FieldValue.serverTimestamp();
  const allowInApp = !pref || pref.inAppEnabled !== false;
  const allowPush = !pref || pref.pushEnabled !== false;

  if (allowInApp) {
    await db.collection("notifications").add({
      organizationId: params.orgId,
      userId: params.userId,
      type: params.type,
      title: params.title.slice(0, 200),
      body: params.body.slice(0, 1000),
      link: params.link.slice(0, 300),
      entityType: params.entityType,
      entityId: params.entityId,
      read: false,
      readAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  let pushSentCount = 0;
  if (allowPush) {
    const subsSnap = await db
      .collection("pushSubscriptions")
      .where("organizationId", "==", params.orgId)
      .where("userId", "==", params.userId)
      .where("isActive", "==", true)
      .get();

    const tokens = subsSnap.docs
      .map((d) => d.data().token)
      .filter((t): t is string => typeof t === "string" && t.length > 0);

    if (tokens.length > 0) {
      try {
        const res = await getMessaging().sendEachForMulticast({
          tokens,
          notification: {
            title: params.title.slice(0, 120),
            body: params.body.slice(0, 240),
          },
          data: {
            link: params.link,
            type: params.type,
            entityId: params.entityId,
          },
        });
        pushSentCount = res.successCount;
      } catch {
        // Ambiente emulado ou ausência de credenciais Web Push não interrompe a notificação in-app
      }
    }
  }

  await db.collection("automationExecutions").add({
    organizationId: params.orgId,
    triggerType: params.type,
    targetUserId: params.userId,
    entityType: params.entityType,
    entityId: params.entityId,
    inAppCreated: allowInApp,
    pushSentCount,
    status: "completed",
    createdAt: now,
  });
}

export const onAppointmentNotification = onDocumentWritten(
  {
    document: "appointments/{appointmentId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!after) return;

    const orgId = typeof after.organizationId === "string" ? after.organizationId : "";
    if (!orgId) return;

    // Criação de solicitação pendente -> notifica equipe
    if (!before && after.status === "pending") {
      const staffIds = await listActiveStaffUserIds(orgId);
      const targets = staffIds.filter((uid) => uid !== after.createdByUid);
      await Promise.all(
        targets.map((uid) =>
          dispatchUserNotification({
            orgId,
            userId: uid,
            type: "appointment.pending",
            title: "Nova solicitação de agendamento",
            body: "Um tutor solicitou um novo horário na agenda.",
            link: "/admin/agenda",
            entityType: "appointments",
            entityId: event.params.appointmentId,
            category: "appointmentReminders",
          })
        )
      );
      return;
    }

    // Mudança de status -> notifica tutor e/ou equipe
    if (before && before.status !== after.status) {
      const tutorUid = await getTutorLinkedUserId(after.tutorId as string | undefined);
      const status = String(after.status ?? "");

      if (status === "cancelled") {
        const staffIds = await listActiveStaffUserIds(orgId);
        await Promise.all([
          ...staffIds.map((uid) =>
            dispatchUserNotification({
              orgId,
              userId: uid,
              type: "appointment.cancelled",
              title: "Atendimento cancelado",
              body: "Um agendamento foi alterado para cancelado.",
              link: "/admin/agenda",
              entityType: "appointments",
              entityId: event.params.appointmentId,
              category: "appointmentReminders",
            })
          ),
          ...(tutorUid
            ? [
                dispatchUserNotification({
                  orgId,
                  userId: tutorUid,
                  type: "appointment.cancelled",
                  title: "Atendimento cancelado",
                  body: "Um agendamento na sua agenda foi cancelado.",
                  link: "/tutor/agendamentos",
                  entityType: "appointments",
                  entityId: event.params.appointmentId,
                  category: "appointmentReminders",
                }),
              ]
            : []),
        ]);
        return;
      }

      if (!tutorUid) return;

      const messagesByStatus: Record<
        string,
        { title: string; body: string; link: string }
      > = {
        confirmed: {
          title: "Atendimento confirmado",
          body: "Seu horário foi confirmado pelo adestrador.",
          link: "/tutor/agendamentos",
        },
        reschedule_requested: {
          title: "Proposta de reagendamento",
          body: "O adestrador sugeriu um ajuste no horário solicitado.",
          link: "/tutor/agendamentos",
        },
        rejected: {
          title: "Solicitação de horário não aprovada",
          body: "Verifique observações e escolha outro horário disponível.",
          link: "/tutor/agendamentos",
        },
        completed: {
          title: "Atendimento concluído",
          body: "Conte como foi a sessão registrando sua avaliação do adestrador.",
          link: "/tutor/avaliacoes",
        },
      };

      const msg = messagesByStatus[status];
      if (!msg) return;

      await dispatchUserNotification({
        orgId,
        userId: tutorUid,
        type: `appointment.${status}`,
        title: msg.title,
        body: msg.body,
        link: msg.link,
        entityType: "appointments",
        entityId: event.params.appointmentId,
        category: "appointmentReminders",
      });
    }
  }
);

export const onTaskAssignmentNotification = onDocumentWritten(
  {
    document: "taskAssignments/{assignmentId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!after) return;

    const orgId = typeof after.organizationId === "string" ? after.organizationId : "";
    if (!orgId) return;

    const taskTitle =
      typeof after.title === "string" && after.title.trim()
        ? after.title.trim()
        : typeof after.titleSnapshot === "string" && after.titleSnapshot.trim()
          ? after.titleSnapshot.trim()
          : "Tarefa de treino";

    if (!before) {
      const tutorUid = await getTutorLinkedUserId(after.tutorId as string | undefined);
      if (!tutorUid) return;
      await dispatchUserNotification({
        orgId,
        userId: tutorUid,
        type: "task.assigned",
        title: "Nova tarefa atribuída",
        body: `${taskTitle} está disponível para o seu cão.`,
        link: "/tutor/tarefas",
        entityType: "taskAssignments",
        entityId: event.params.assignmentId,
        category: "taskReminders",
      });
      return;
    }

    if (before.status !== after.status) {
      const status = String(after.status ?? "");
      if (status === "submitted") {
        const staffIds = await listActiveStaffUserIds(orgId);
        await Promise.all(
          staffIds.map((uid) =>
            dispatchUserNotification({
              orgId,
              userId: uid,
              type: "task.submitted",
              title: "Tarefa enviada para avaliação",
              body: `${taskTitle} aguarda revisão da equipe.`,
              link: "/admin/tarefas",
              entityType: "taskAssignments",
              entityId: event.params.assignmentId,
              category: "taskReminders",
            })
          )
        );
      } else if (status === "approved" || status === "needs_revision") {
        const tutorUid = await getTutorLinkedUserId(after.tutorId as string | undefined);
        if (!tutorUid) return;
        await dispatchUserNotification({
          orgId,
          userId: tutorUid,
          type: `task.${status}`,
          title:
            status === "approved"
              ? "Tarefa aprovada!"
              : "Ajuste solicitado na tarefa",
          body:
            status === "approved"
              ? `Parabéns! A entrega de "${taskTitle}" foi aprovada.`
              : `O adestrador pediu um novo envio em "${taskTitle}".`,
          link: "/tutor/tarefas",
          entityType: "taskAssignments",
          entityId: event.params.assignmentId,
          category: "taskReminders",
        });
      }
    }
  }
);

export const onVideoSubmissionNotification = onDocumentWritten(
  {
    document: "videoSubmissions/{submissionId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!after) return;

    const orgId = typeof after.organizationId === "string" ? after.organizationId : "";
    if (!orgId) return;

    const videoTitle =
      typeof after.title === "string" && after.title.trim()
        ? after.title.trim()
        : "Vídeo de treino";

    if (!before) {
      const staffIds = await listActiveStaffUserIds(orgId);
      const targets = staffIds.filter((uid) => uid !== after.uploadedByUid);
      await Promise.all(
        targets.map((uid) =>
          dispatchUserNotification({
            orgId,
            userId: uid,
            type: "video.submitted",
            title: "Novo vídeo privado recebido",
            body: `O vídeo "${videoTitle}" aguarda análise técnica.`,
            link: "/admin/videos",
            entityType: "videoSubmissions",
            entityId: event.params.submissionId,
            category: "videoFeedbackAlerts",
          })
        )
      );
      return;
    }

    if (before.status !== after.status && after.status === "reviewed") {
      const tutorUid = await getTutorLinkedUserId(after.tutorId as string | undefined);
      if (!tutorUid) return;
      await dispatchUserNotification({
        orgId,
        userId: tutorUid,
        type: "video.reviewed",
        title: "Feedback disponível no seu vídeo",
        body: `O adestrador analisou "${videoTitle}" e deixou orientações.`,
        link: "/tutor/evolucao",
        entityType: "videoSubmissions",
        entityId: event.params.submissionId,
        category: "videoFeedbackAlerts",
      });
    }
  }
);

export const onTrainerReviewNotification = onDocumentCreated(
  {
    document: "trainerReviews/{reviewId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const orgId = typeof data.organizationId === "string" ? data.organizationId : "";
    if (!orgId) return;

    const rating = Number(data.overallRating ?? 0);
    const staffIds = await listActiveStaffUserIds(orgId);
    await Promise.all(
      staffIds.map((uid) =>
        dispatchUserNotification({
          orgId,
          userId: uid,
          type: "review.created",
          title: "Nova avaliação de atendimento",
          body: `Um tutor avaliou a sessão com nota ${rating}/5.`,
          link: "/admin/avaliacoes-adestrador",
          entityType: "trainerReviews",
          entityId: event.params.reviewId,
          category: "reviewAlerts",
        })
      )
    );
  }
);

export const onReviewResponseNotification = onDocumentCreated(
  {
    document: "reviewResponses/{responseId}",
    region: "southamerica-east1",
  },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const orgId = typeof data.organizationId === "string" ? data.organizationId : "";
    if (!orgId) return;

    const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
    if (!tutorUid) return;

    await dispatchUserNotification({
      orgId,
      userId: tutorUid,
      type: "review.responded",
      title: "Resposta à sua avaliação",
      body: "O adestrador respondeu ao seu feedback de atendimento.",
      link: "/tutor/avaliacoes",
      entityType: "reviewResponses",
      entityId: event.params.responseId,
      category: "reviewAlerts",
    });
  }
);
