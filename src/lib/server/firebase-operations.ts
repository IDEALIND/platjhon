import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import {
  canVerifyAdminTokens,
  getAdminApp,
  getAdminAuth,
  getAdminDb,
} from "@/lib/firebase/admin";
import type { AppRole } from "@/lib/auth/types";
import { ServerActionError, type AuthenticatedCaller } from "@/lib/server/auth-guard";

export async function isPlatformInitializedServer(): Promise<boolean> {
  if (!canVerifyAdminTokens()) {
    return false;
  }
  try {
    const snap = await getAdminDb().collection("organizations").limit(1).get();
    return !snap.empty;
  } catch {
    return false;
  }
}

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

export async function bootstrapOrganizationServer(
  caller: AuthenticatedCaller,
  input: { organizationName?: string; ownerName?: string }
) {
  const auth = getAdminAuth();
  const db = getAdminDb();

  const uid = caller.uid;
  const email = caller.email;
  const displayName =
    typeof input.ownerName === "string" && input.ownerName.trim().length >= 2
      ? input.ownerName.trim().slice(0, 120)
      : caller.name || "Proprietário";
  const orgName =
    typeof input.organizationName === "string" && input.organizationName.trim().length >= 2
      ? input.organizationName.trim().slice(0, 120)
      : "JHON DOG TRAINER";

  const existingMembers = await db
    .collection("organizationMembers")
    .where("userId", "==", uid)
    .where("status", "==", "active")
    .limit(1)
    .get();

  if (!existingMembers.empty) {
    const memberDoc = existingMembers.docs[0];
    const member = memberDoc.data();
    await auth.setCustomUserClaims(uid, {
      orgId: member.organizationId,
      role: member.role,
      memberId: memberDoc.id,
      ...(member.tutorId ? { tutorId: member.tutorId } : {}),
    });

    return {
      alreadyInitialized: true,
      orgId: String(member.organizationId),
      role: member.role as AppRole,
    };
  }

  // Segurança: impede criação de novas organizações por desconhecidos após o primeiro proprietário
  const existingOrgs = await db.collection("organizations").limit(1).get();
  if (!existingOrgs.empty) {
    throw new ServerActionError(
      403,
      "A plataforma já foi inicializada por um proprietário. Novos acessos devem ser liberados pelo painel administrativo."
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
}

export async function syncSessionClaimsServer(caller: AuthenticatedCaller) {
  const auth = getAdminAuth();
  const db = getAdminDb();

  const memberships = await db
    .collection("organizationMembers")
    .where("userId", "==", caller.uid)
    .where("status", "==", "active")
    .limit(1)
    .get();

  if (memberships.empty) {
    throw new ServerActionError(
      403,
      "Nenhum vínculo ativo encontrado para esta conta."
    );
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

  await auth.setCustomUserClaims(caller.uid, claims);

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
}

export async function provisionOrganizationUserServer(
  caller: AuthenticatedCaller,
  input: {
    role?: AppRole;
    email?: string;
    displayName?: string;
    temporaryPassword?: string;
    tutorId?: string;
  }
) {
  const auth = getAdminAuth();
  const db = getAdminDb();

  if (!caller.orgId) {
    throw new ServerActionError(403, "Organização não identificada no token.");
  }

  const targetRole = input.role;
  if (targetRole !== "tutor" && targetRole !== "trainer") {
    throw new ServerActionError(
      400,
      "Perfil inválido. Permitido apenas tutor ou trainer."
    );
  }
  if (targetRole === "trainer" && caller.role !== "owner") {
    throw new ServerActionError(
      403,
      "Apenas o proprietário pode adicionar adestradores."
    );
  }
  if (
    targetRole === "tutor" &&
    caller.role !== "owner" &&
    caller.role !== "trainer"
  ) {
    throw new ServerActionError(
      403,
      "Permissão insuficiente para provisionar tutor."
    );
  }

  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  const temporaryPassword =
    typeof input.temporaryPassword === "string" ? input.temporaryPassword : undefined;
  const tutorId = typeof input.tutorId === "string" ? input.tutorId.trim() : undefined;

  if (!email || !email.includes("@")) {
    throw new ServerActionError(400, "E-mail inválido.");
  }
  if (displayName.length < 2 || displayName.length > 120) {
    throw new ServerActionError(400, "Nome completo inválido.");
  }
  if (targetRole === "tutor" && !tutorId) {
    throw new ServerActionError(400, "tutorId é obrigatório para acesso de tutor.");
  }

  if (tutorId) {
    const tutorSnap = await db.collection("tutors").doc(tutorId).get();
    if (!tutorSnap.exists || tutorSnap.data()?.organizationId !== caller.orgId) {
      throw new ServerActionError(
        404,
        "Registro do tutor não encontrado nesta organização."
      );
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

  const memberId = `${caller.orgId}_${userRecord.uid}`;
  const claims: Record<string, string> = {
    orgId: caller.orgId,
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
      defaultOrganizationId: caller.orgId,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  batch.set(
    db.collection("organizationMembers").doc(memberId),
    {
      organizationId: caller.orgId,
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
    organizationId: caller.orgId,
    actorUid: caller.uid,
    actorRole: caller.role ?? "owner",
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
    orgId: caller.orgId,
  };
}

export async function syncExerciseCompletionProgressServer(
  caller: AuthenticatedCaller,
  input: { planId?: string; planExerciseId?: string }
) {
  const db = getAdminDb();
  if (!caller.orgId) {
    throw new ServerActionError(403, "Organização não identificada.");
  }

  const planId = typeof input.planId === "string" ? input.planId.trim() : "";
  const planExerciseId =
    typeof input.planExerciseId === "string" ? input.planExerciseId.trim() : "";

  if (!planId || !planExerciseId) {
    throw new ServerActionError(400, "planId e planExerciseId são obrigatórios.");
  }

  const planSnap = await db.collection("trainingPlans").doc(planId).get();
  if (!planSnap.exists || planSnap.data()?.organizationId !== caller.orgId) {
    throw new ServerActionError(404, "Plano de treinamento não encontrado.");
  }
  if (
    caller.role === "tutor" &&
    planSnap.data()?.tutorId !== caller.tutorId
  ) {
    throw new ServerActionError(403, "Permissão negada para este plano.");
  }

  const [completionsSnap, planExercisesSnap] = await Promise.all([
    db
      .collection("exerciseCompletions")
      .where("organizationId", "==", caller.orgId)
      .where("planId", "==", planId)
      .get(),
    db
      .collection("planExercises")
      .where("organizationId", "==", caller.orgId)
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
    if (isMastered) completedExercises += 1;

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
    totalExercises === 0
      ? 0
      : Math.min(100, Math.round((ratioSum / totalExercises) * 100));

  batch.update(db.collection("trainingPlans").doc(planId), {
    totalExercises,
    completedExercises,
    progressPercent,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();
  return { totalExercises, completedExercises, progressPercent };
}

export async function confirmAppointmentServer(
  caller: AuthenticatedCaller,
  input: {
    appointmentId?: string;
    trainerUid?: string | null;
    meetingUrl?: string | null;
    locationNotes?: string | null;
    staffNotes?: string | null;
    recurrence?: {
      daysOfWeek?: number[];
      untilDateStr?: string;
    } | null;
  }
) {
  const db = getAdminDb();

  if (!caller.orgId || (caller.role !== "owner" && caller.role !== "trainer")) {
    throw new ServerActionError(
      403,
      "Apenas administrador ou adestrador podem confirmar agendamentos."
    );
  }

  const appointmentId =
    typeof input.appointmentId === "string" ? input.appointmentId.trim() : "";
  if (!appointmentId) {
    throw new ServerActionError(400, "appointmentId obrigatório.");
  }

  const optionalTrainerUid =
    typeof input.trainerUid === "string" && input.trainerUid.trim()
      ? input.trainerUid.trim().slice(0, 128)
      : null;
  const meetingUrl =
    typeof input.meetingUrl === "string" &&
    /^https?:\/\/.+/.test(input.meetingUrl.trim())
      ? input.meetingUrl.trim().slice(0, 1000)
      : undefined;
  const locationNotes =
    typeof input.locationNotes === "string"
      ? input.locationNotes.trim().slice(0, 500) || null
      : undefined;
  const staffNotes =
    typeof input.staffNotes === "string"
      ? input.staffNotes.trim().slice(0, 2000) || null
      : undefined;

  const rawRecurrenceDays = Array.isArray(input.recurrence?.daysOfWeek)
    ? Array.from(
        new Set(
          input.recurrence!.daysOfWeek!.filter(
            (d) => Number.isInteger(d) && d >= 0 && d <= 6
          )
        )
      )
    : [];
  const rawUntilDate =
    typeof input.recurrence?.untilDateStr === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(input.recurrence.untilDateStr.trim())
      ? input.recurrence.untilDateStr.trim()
      : null;
  const hasRecurrence = rawRecurrenceDays.length > 0 && Boolean(rawUntilDate);
  const recurrenceGroupId = hasRecurrence ? `rec_${appointmentId}` : null;

  const apptRef = db.collection("appointments").doc(appointmentId);
  const lockRef = db.collection("slotLocks").doc(appointmentId);

  const txResult = await db.runTransaction(async (tx) => {
    const apptSnap = await tx.get(apptRef);
    if (!apptSnap.exists) {
      throw new ServerActionError(404, "Agendamento não encontrado.");
    }

    const appt = apptSnap.data()!;
    if (appt.organizationId !== caller.orgId) {
      throw new ServerActionError(403, "Agendamento pertence a outra organização.");
    }

    if (appt.status !== "pending" && appt.status !== "reschedule_requested") {
      throw new ServerActionError(
        400,
        `Agendamento no estado '${String(appt.status)}' não pode ser confirmado.`
      );
    }

    const startAt = appt.startAt as Timestamp;
    const endAt = appt.endAt as Timestamp;
    if (!(startAt instanceof Timestamp) || !(endAt instanceof Timestamp)) {
      throw new ServerActionError(400, "Horário do agendamento inválido.");
    }
    const startMs = startAt.toMillis();
    const endMs = endAt.toMillis();
    if (endMs <= startMs) {
      throw new ServerActionError(400, "Término deve ser após início.");
    }

    const trainerUid =
      optionalTrainerUid ??
      (typeof appt.trainerUid === "string" && appt.trainerUid.trim()
        ? appt.trainerUid.trim()
        : caller.orgId);

    const blockedSnap = await tx.get(
      db.collection("blockedDates").where("organizationId", "==", caller.orgId)
    );
    const apptDateRecife = toRecifeDateStrServer(startAt.toDate());
    for (const bDoc of blockedSnap.docs) {
      const b = bDoc.data();
      if (b.allDay && b.date === apptDateRecife) {
        throw new ServerActionError(400, "Esta data está bloqueada na agenda.");
      }
      if (
        !b.allDay &&
        b.startAt instanceof Timestamp &&
        b.endAt instanceof Timestamp &&
        b.startAt.toMillis() < endMs &&
        b.endAt.toMillis() > startMs
      ) {
        throw new ServerActionError(
          400,
          "Este horário coincide com um bloqueio de agenda."
        );
      }
    }

    const locksSnap = await tx.get(
      db
        .collection("slotLocks")
        .where("organizationId", "==", caller.orgId)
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
          throw new ServerActionError(
            409,
            "Conflito de horário: já existe outro atendimento confirmado nesta faixa."
          );
        }
      }
    }

    const now = FieldValue.serverTimestamp();

    tx.set(lockRef, {
      organizationId: caller.orgId,
      appointmentId,
      trainerUid,
      startAt,
      endAt,
      createdAt: now,
    });

    const apptPatch: Record<string, unknown> = {
      status: "confirmed",
      slotLockId: lockRef.id,
      trainerUid,
      requestedStartAt: null,
      requestedEndAt: null,
      rescheduleReason: null,
      rescheduleRequestedBy: null,
      updatedAt: now,
    };
    if (recurrenceGroupId) apptPatch.recurrenceGroupId = recurrenceGroupId;
    if (meetingUrl !== undefined) apptPatch.meetingUrl = meetingUrl;
    if (locationNotes !== undefined) apptPatch.locationNotes = locationNotes;
    if (staffNotes !== undefined) apptPatch.staffNotes = staffNotes;

    tx.update(apptRef, apptPatch);
    tx.set(db.collection("auditLogs").doc(), {
      organizationId: caller.orgId,
      actorUid: caller.uid,
      actorRole: caller.role,
      action: "appointment.confirmed",
      targetCollection: "appointments",
      targetId: appointmentId,
      metadata: { trainerUid, slotLockId: lockRef.id, recurrenceGroupId },
      createdAt: now,
    });

    return {
      appointmentId,
      slotLockId: lockRef.id,
      status: "confirmed",
      tutorId: String(appt.tutorId ?? ""),
      dogId: String(appt.dogId ?? ""),
      serviceId: (appt.serviceId as string | null) ?? null,
      modality: String(appt.modality ?? "in_person"),
      trainerUid,
      startDate: startAt.toDate(),
      durationMs: endMs - startMs,
      baseDateStr: apptDateRecife,
      locationNotes:
        locationNotes !== undefined
          ? locationNotes
          : ((appt.locationNotes as string | null) ?? null),
      meetingUrl:
        meetingUrl !== undefined
          ? meetingUrl
          : ((appt.meetingUrl as string | null) ?? null),
      tutorNotes: (appt.tutorNotes as string | null) ?? null,
      staffNotes:
        staffNotes !== undefined
          ? staffNotes
          : ((appt.staffNotes as string | null) ?? null),
    };
  });

  let createdCount = 1;
  const skippedDates: string[] = [];

  if (hasRecurrence && rawUntilDate && rawUntilDate >= txResult.baseDateStr) {
    const startTimeParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Recife",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(txResult.startDate);

    const daySet = new Set(rawRecurrenceDays);
    const candidateDates: string[] = [];
    const cursorDate = new Date(`${txResult.baseDateStr}T12:00:00-03:00`);
    let guard = 0;
    while (candidateDates.length < 60 && guard < 366) {
      const dateStr = toRecifeDateStrServer(cursorDate);
      if (dateStr > rawUntilDate) break;
      if (dateStr !== txResult.baseDateStr && daySet.has(cursorDate.getUTCDay())) {
        candidateDates.push(dateStr);
      }
      cursorDate.setUTCDate(cursorDate.getUTCDate() + 1);
      guard += 1;
    }

    if (candidateDates.length > 0) {
      const [blockedSnap, existingLocksSnap] = await Promise.all([
        db.collection("blockedDates").where("organizationId", "==", caller.orgId).get(),
        db
          .collection("slotLocks")
          .where("organizationId", "==", caller.orgId)
          .where("trainerUid", "==", txResult.trainerUid)
          .get(),
      ]);

      const blocks = blockedSnap.docs.map((d) => d.data());
      const locks = existingLocksSnap.docs
        .map((d) => d.data())
        .filter((l) => l.startAt instanceof Timestamp && l.endAt instanceof Timestamp)
        .map((l) => ({
          startMs: (l.startAt as Timestamp).toMillis(),
          endMs: (l.endAt as Timestamp).toMillis(),
        }));

      const batch = db.batch();
      let batchOps = 0;
      const nowServer = FieldValue.serverTimestamp();

      for (const dateStr of candidateDates) {
        const occStart = new Date(`${dateStr}T${startTimeParts}:00-03:00`);
        const occEnd = new Date(occStart.getTime() + txResult.durationMs);
        const sMs = occStart.getTime();
        const eMs = occEnd.getTime();

        const isBlocked = blocks.some((b) => {
          if (b.allDay && b.date === dateStr) return true;
          if (
            !b.allDay &&
            b.startAt instanceof Timestamp &&
            b.endAt instanceof Timestamp &&
            b.startAt.toMillis() < eMs &&
            b.endAt.toMillis() > sMs
          ) {
            return true;
          }
          return false;
        });

        const hasConflict = locks.some((l) => l.startMs < eMs && l.endMs > sMs);

        if (isBlocked || hasConflict) {
          skippedDates.push(dateStr);
          continue;
        }

        const newApptRef = db.collection("appointments").doc();
        const newLockRef = db.collection("slotLocks").doc(newApptRef.id);
        const startTs = Timestamp.fromDate(occStart);
        const endTs = Timestamp.fromDate(occEnd);

        batch.set(newApptRef, {
          organizationId: caller.orgId,
          tutorId: txResult.tutorId,
          dogId: txResult.dogId,
          serviceId: txResult.serviceId,
          trainerUid: txResult.trainerUid,
          modality: txResult.modality,
          status: "confirmed",
          startAt: startTs,
          endAt: endTs,
          timezone: "America/Recife",
          locationNotes: txResult.locationNotes,
          meetingUrl: txResult.meetingUrl,
          tutorNotes: txResult.tutorNotes,
          staffNotes: txResult.staffNotes,
          cancelReason: null,
          cancelledByUid: null,
          slotLockId: newLockRef.id,
          recurrenceGroupId,
          requestedStartAt: null,
          requestedEndAt: null,
          rescheduleReason: null,
          rescheduleRequestedBy: null,
          createdByUid: caller.uid,
          createdAt: nowServer,
          updatedAt: nowServer,
        });

        batch.set(newLockRef, {
          organizationId: caller.orgId,
          appointmentId: newApptRef.id,
          trainerUid: txResult.trainerUid,
          startAt: startTs,
          endAt: endTs,
          createdAt: nowServer,
        });

        locks.push({ startMs: sMs, endMs: eMs });
        createdCount += 1;
        batchOps += 2;
      }

      if (batchOps > 0) {
        await batch.commit();
      }
    }
  }

  await dispatchDomainNotificationEvent(caller, {
    eventType: "appointment.confirmed",
    entityId: appointmentId,
  }).catch(() => {});

  return {
    appointmentId: txResult.appointmentId,
    slotLockId: txResult.slotLockId,
    status: txResult.status,
    createdCount,
    skippedDates,
  };
}

export async function requestTutorRescheduleServer(
  caller: AuthenticatedCaller,
  input: {
    appointmentId?: string;
    requestedStartIso?: string;
    requestedEndIso?: string;
    reason?: string | null;
  }
) {
  const db = getAdminDb();

  if (!caller.orgId || caller.role !== "tutor" || !caller.tutorId) {
    throw new ServerActionError(
      403,
      "Apenas o tutor autenticado pode solicitar troca do próprio horário."
    );
  }

  const appointmentId =
    typeof input.appointmentId === "string" ? input.appointmentId.trim() : "";
  if (!appointmentId) {
    throw new ServerActionError(400, "appointmentId obrigatório.");
  }

  const reqStart = input.requestedStartIso ? new Date(input.requestedStartIso) : null;
  const reqEnd = input.requestedEndIso ? new Date(input.requestedEndIso) : null;
  if (
    !reqStart ||
    !reqEnd ||
    Number.isNaN(reqStart.getTime()) ||
    Number.isNaN(reqEnd.getTime()) ||
    reqEnd.getTime() <= reqStart.getTime()
  ) {
    throw new ServerActionError(400, "Informe uma nova data e horário válidos.");
  }
  if (reqStart.getTime() <= Date.now()) {
    throw new ServerActionError(400, "Escolha um horário futuro para a troca.");
  }

  const reason =
    typeof input.reason === "string" && input.reason.trim().length > 0
      ? input.reason.trim().slice(0, 500)
      : null;

  const apptRef = db.collection("appointments").doc(appointmentId);
  const apptSnap = await apptRef.get();
  if (!apptSnap.exists) {
    throw new ServerActionError(404, "Agendamento não encontrado.");
  }
  const appt = apptSnap.data()!;
  if (appt.organizationId !== caller.orgId || appt.tutorId !== caller.tutorId) {
    throw new ServerActionError(403, "Permissão negada para este agendamento.");
  }
  if (
    appt.status !== "pending" &&
    appt.status !== "confirmed" &&
    appt.status !== "reschedule_requested"
  ) {
    throw new ServerActionError(
      400,
      "Este agendamento não aceita solicitação de troca de horário."
    );
  }

  const trainerUid =
    typeof appt.trainerUid === "string" && appt.trainerUid.trim()
      ? appt.trainerUid.trim()
      : caller.orgId;
  const reqStartMs = reqStart.getTime();
  const reqEndMs = reqEnd.getTime();
  const reqDateStr = toRecifeDateStrServer(reqStart);

  const [blockedSnap, locksSnap] = await Promise.all([
    db.collection("blockedDates").where("organizationId", "==", caller.orgId).get(),
    db
      .collection("slotLocks")
      .where("organizationId", "==", caller.orgId)
      .where("trainerUid", "==", trainerUid)
      .get(),
  ]);

  for (const bDoc of blockedSnap.docs) {
    const b = bDoc.data();
    if (b.allDay && b.date === reqDateStr) {
      throw new ServerActionError(400, "A data escolhida está bloqueada na agenda.");
    }
    if (
      !b.allDay &&
      b.startAt instanceof Timestamp &&
      b.endAt instanceof Timestamp &&
      b.startAt.toMillis() < reqEndMs &&
      b.endAt.toMillis() > reqStartMs
    ) {
      throw new ServerActionError(400, "O horário escolhido coincide com um bloqueio.");
    }
  }

  for (const lDoc of locksSnap.docs) {
    if (lDoc.id === appointmentId) continue;
    const lock = lDoc.data();
    if (
      lock.startAt instanceof Timestamp &&
      lock.endAt instanceof Timestamp &&
      lock.startAt.toMillis() < reqEndMs &&
      lock.endAt.toMillis() > reqStartMs
    ) {
      throw new ServerActionError(
        409,
        "Este horário já está reservado. Escolha outro horário livre."
      );
    }
  }

  const now = FieldValue.serverTimestamp();
  await apptRef.update({
    status: "reschedule_requested",
    requestedStartAt: Timestamp.fromDate(reqStart),
    requestedEndAt: Timestamp.fromDate(reqEnd),
    rescheduleReason: reason,
    rescheduleRequestedBy: "tutor",
    updatedAt: now,
  });

  await dispatchDomainNotificationEvent(caller, {
    eventType: "appointment.tutor_reschedule_requested",
    entityId: appointmentId,
  }).catch(() => {});

  return { ok: true, appointmentId, status: "reschedule_requested" };
}

export async function resolveRescheduleRequestServer(
  caller: AuthenticatedCaller,
  input: {
    appointmentId?: string;
    decision: "approve" | "reject";
    staffNotes?: string | null;
  }
) {
  const db = getAdminDb();

  if (!caller.orgId || (caller.role !== "owner" && caller.role !== "trainer")) {
    throw new ServerActionError(
      403,
      "Apenas administrador ou adestrador podem responder pedidos de troca."
    );
  }

  const appointmentId =
    typeof input.appointmentId === "string" ? input.appointmentId.trim() : "";
  if (!appointmentId) {
    throw new ServerActionError(400, "appointmentId obrigatório.");
  }

  const staffNotes =
    typeof input.staffNotes === "string"
      ? input.staffNotes.trim().slice(0, 2000) || null
      : undefined;

  const apptRef = db.collection("appointments").doc(appointmentId);
  const lockRef = db.collection("slotLocks").doc(appointmentId);

  if (input.decision === "reject") {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(apptRef);
      if (!snap.exists) throw new ServerActionError(404, "Agendamento não encontrado.");
      const appt = snap.data()!;
      if (appt.organizationId !== caller.orgId) {
        throw new ServerActionError(403, "Permissão negada.");
      }

      const restoredStatus = appt.slotLockId ? "confirmed" : "pending";
      const patch: Record<string, unknown> = {
        status: restoredStatus,
        requestedStartAt: null,
        requestedEndAt: null,
        rescheduleReason: null,
        rescheduleRequestedBy: null,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (staffNotes !== undefined) patch.staffNotes = staffNotes;
      tx.update(apptRef, patch);
    });

    await dispatchDomainNotificationEvent(caller, {
      eventType: "appointment.reschedule_rejected",
      entityId: appointmentId,
    }).catch(() => {});

    return { ok: true, appointmentId, decision: "reject" };
  }

  // Approve: move startAt/endAt to requestedStartAt/requestedEndAt & swap slotLock atomically
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(apptRef);
    if (!snap.exists) throw new ServerActionError(404, "Agendamento não encontrado.");
    const appt = snap.data()!;
    if (appt.organizationId !== caller.orgId) {
      throw new ServerActionError(403, "Permissão negada.");
    }

    const reqStart = appt.requestedStartAt as Timestamp | null;
    const reqEnd = appt.requestedEndAt as Timestamp | null;
    if (!(reqStart instanceof Timestamp) || !(reqEnd instanceof Timestamp)) {
      throw new ServerActionError(
        400,
        "Não há um novo horário solicitado neste agendamento."
      );
    }

    const trainerUid =
      typeof appt.trainerUid === "string" && appt.trainerUid.trim()
        ? appt.trainerUid.trim()
        : caller.orgId;
    const sMs = reqStart.toMillis();
    const eMs = reqEnd.toMillis();
    const dateStr = toRecifeDateStrServer(reqStart.toDate());

    const blockedSnap = await tx.get(
      db.collection("blockedDates").where("organizationId", "==", caller.orgId)
    );
    for (const bDoc of blockedSnap.docs) {
      const b = bDoc.data();
      if (b.allDay && b.date === dateStr) {
        throw new ServerActionError(400, "A nova data está bloqueada na agenda.");
      }
      if (
        !b.allDay &&
        b.startAt instanceof Timestamp &&
        b.endAt instanceof Timestamp &&
        b.startAt.toMillis() < eMs &&
        b.endAt.toMillis() > sMs
      ) {
        throw new ServerActionError(400, "O novo horário coincide com um bloqueio.");
      }
    }

    const locksSnap = await tx.get(
      db
        .collection("slotLocks")
        .where("organizationId", "==", caller.orgId)
        .where("trainerUid", "==", trainerUid)
        .where("startAt", "<", reqEnd)
    );
    for (const lDoc of locksSnap.docs) {
      if (lDoc.id === lockRef.id) continue;
      const lock = lDoc.data();
      if (lock.endAt instanceof Timestamp && lock.endAt.toMillis() > sMs) {
        throw new ServerActionError(
          409,
          "Conflito de horário: já existe outro atendimento confirmado nessa faixa."
        );
      }
    }

    const now = FieldValue.serverTimestamp();
    tx.set(lockRef, {
      organizationId: caller.orgId,
      appointmentId,
      trainerUid,
      startAt: reqStart,
      endAt: reqEnd,
      createdAt: now,
    });

    const patch: Record<string, unknown> = {
      startAt: reqStart,
      endAt: reqEnd,
      status: "confirmed",
      slotLockId: lockRef.id,
      trainerUid,
      requestedStartAt: null,
      requestedEndAt: null,
      rescheduleReason: null,
      rescheduleRequestedBy: null,
      updatedAt: now,
    };
    if (staffNotes !== undefined) patch.staffNotes = staffNotes;
    tx.update(apptRef, patch);
  });

  await dispatchDomainNotificationEvent(caller, {
    eventType: "appointment.reschedule_approved",
    entityId: appointmentId,
  }).catch(() => {});

  return { ok: true, appointmentId, decision: "approve" };
}

export async function createRecurringScheduleServer(
  caller: AuthenticatedCaller,
  input: {
    tutorId?: string;
    dogId?: string;
    modality?: "in_person" | "online";
    startTime?: string;
    durationMinutes?: number;
    daysOfWeek?: number[];
    startDateStr?: string;
    untilDateStr?: string;
    locationNotes?: string | null;
    staffNotes?: string | null;
  }
) {
  const db = getAdminDb();

  if (!caller.orgId || (caller.role !== "owner" && caller.role !== "trainer")) {
    throw new ServerActionError(
      403,
      "Apenas administrador ou adestrador podem montar a escala de atendimentos."
    );
  }

  const tutorId = typeof input.tutorId === "string" ? input.tutorId.trim() : "";
  const dogId = typeof input.dogId === "string" ? input.dogId.trim() : "";
  const modality = input.modality === "online" ? "online" : "in_person";
  const startTime =
    typeof input.startTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime.trim())
      ? input.startTime.trim()
      : "";
  const durationMinutes =
    typeof input.durationMinutes === "number" &&
    Number.isFinite(input.durationMinutes) &&
    input.durationMinutes >= 15 &&
    input.durationMinutes <= 480
      ? Math.round(input.durationMinutes)
      : 60;
  const startDateStr =
    typeof input.startDateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.startDateStr.trim())
      ? input.startDateStr.trim()
      : "";
  const untilDateStr =
    typeof input.untilDateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.untilDateStr.trim())
      ? input.untilDateStr.trim()
      : "";
  const daysOfWeek = Array.isArray(input.daysOfWeek)
    ? Array.from(
        new Set(input.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
      )
    : [];

  if (!tutorId || !dogId) {
    throw new ServerActionError(400, "Selecione o tutor e o cão.");
  }
  if (!startTime) {
    throw new ServerActionError(400, "Informe um horário inicial válido (HH:MM).");
  }
  if (!startDateStr || !untilDateStr || untilDateStr < startDateStr) {
    throw new ServerActionError(400, "Informe um período de datas válido.");
  }
  if (daysOfWeek.length === 0) {
    throw new ServerActionError(400, "Selecione ao menos um dia da semana.");
  }

  const dogSnap = await db.collection("dogs").doc(dogId).get();
  if (
    !dogSnap.exists ||
    dogSnap.get("organizationId") !== caller.orgId ||
    dogSnap.get("tutorId") !== tutorId
  ) {
    throw new ServerActionError(400, "Cão não encontrado ou não pertence ao tutor selecionado.");
  }

  const daySet = new Set(daysOfWeek);
  const candidateDates: string[] = [];
  const cursorDate = new Date(`${startDateStr}T12:00:00-03:00`);
  let guard = 0;
  while (candidateDates.length < 60 && guard < 366) {
    const dStr = toRecifeDateStrServer(cursorDate);
    if (dStr > untilDateStr) break;
    if (daySet.has(cursorDate.getUTCDay())) {
      candidateDates.push(dStr);
    }
    cursorDate.setUTCDate(cursorDate.getUTCDate() + 1);
    guard += 1;
  }

  if (candidateDates.length === 0) {
    throw new ServerActionError(
      400,
      "Nenhuma data corresponde aos dias da semana selecionados dentro desse período."
    );
  }

  const trainerUid = caller.orgId;
  const [blockedSnap, existingLocksSnap] = await Promise.all([
    db.collection("blockedDates").where("organizationId", "==", caller.orgId).get(),
    db
      .collection("slotLocks")
      .where("organizationId", "==", caller.orgId)
      .where("trainerUid", "==", trainerUid)
      .get(),
  ]);

  const blocks = blockedSnap.docs.map((d) => d.data());
  const locks = existingLocksSnap.docs
    .map((d) => d.data())
    .filter((l) => l.startAt instanceof Timestamp && l.endAt instanceof Timestamp)
    .map((l) => ({
      startMs: (l.startAt as Timestamp).toMillis(),
      endMs: (l.endAt as Timestamp).toMillis(),
    }));

  const locationNotes =
    typeof input.locationNotes === "string" && input.locationNotes.trim()
      ? input.locationNotes.trim().slice(0, 500)
      : null;
  const staffNotes =
    typeof input.staffNotes === "string" && input.staffNotes.trim()
      ? input.staffNotes.trim().slice(0, 2000)
      : null;

  const recurrenceGroupId = `sched_${Date.now()}_${dogId.slice(0, 6)}`;
  const batch = db.batch();
  const nowServer = FieldValue.serverTimestamp();
  const skippedDates: string[] = [];
  let createdCount = 0;
  let firstCreatedId: string | null = null;

  for (const dateStr of candidateDates) {
    const occStart = new Date(`${dateStr}T${startTime}:00-03:00`);
    const occEnd = new Date(occStart.getTime() + durationMinutes * 60 * 1000);
    const sMs = occStart.getTime();
    const eMs = occEnd.getTime();

    const isBlocked = blocks.some((b) => {
      if (b.allDay && b.date === dateStr) return true;
      if (
        !b.allDay &&
        b.startAt instanceof Timestamp &&
        b.endAt instanceof Timestamp &&
        b.startAt.toMillis() < eMs &&
        b.endAt.toMillis() > sMs
      ) {
        return true;
      }
      return false;
    });

    const hasConflict = locks.some((l) => l.startMs < eMs && l.endMs > sMs);

    if (isBlocked || hasConflict) {
      skippedDates.push(dateStr);
      continue;
    }

    const newApptRef = db.collection("appointments").doc();
    const newLockRef = db.collection("slotLocks").doc(newApptRef.id);
    const startTs = Timestamp.fromDate(occStart);
    const endTs = Timestamp.fromDate(occEnd);

    batch.set(newApptRef, {
      organizationId: caller.orgId,
      tutorId,
      dogId,
      serviceId: null,
      trainerUid,
      modality,
      status: "confirmed",
      startAt: startTs,
      endAt: endTs,
      timezone: "America/Recife",
      locationNotes,
      meetingUrl: null,
      tutorNotes: null,
      staffNotes,
      cancelReason: null,
      cancelledByUid: null,
      slotLockId: newLockRef.id,
      recurrenceGroupId,
      requestedStartAt: null,
      requestedEndAt: null,
      rescheduleReason: null,
      rescheduleRequestedBy: null,
      createdByUid: caller.uid,
      createdAt: nowServer,
      updatedAt: nowServer,
    });

    batch.set(newLockRef, {
      organizationId: caller.orgId,
      appointmentId: newApptRef.id,
      trainerUid,
      startAt: startTs,
      endAt: endTs,
      createdAt: nowServer,
    });

    locks.push({ startMs: sMs, endMs: eMs });
    if (!firstCreatedId) firstCreatedId = newApptRef.id;
    createdCount += 1;
  }

  if (createdCount === 0) {
    throw new ServerActionError(
      409,
      "Todos os dias selecionados já estão ocupados ou bloqueados neste horário."
    );
  }

  await batch.commit();

  if (firstCreatedId) {
    await dispatchDomainNotificationEvent(caller, {
      eventType: "appointment.confirmed",
      entityId: firstCreatedId,
    }).catch(() => {});
  }

  return { createdCount, skippedDates, recurrenceGroupId };
}

export async function syncAppointmentSlotLockServer(
  caller: AuthenticatedCaller,
  input: { appointmentId?: string }
) {
  const db = getAdminDb();
  const appointmentId =
    typeof input.appointmentId === "string" ? input.appointmentId.trim() : "";
  if (!appointmentId) {
    throw new ServerActionError(400, "appointmentId obrigatório.");
  }

  const apptSnap = await db.collection("appointments").doc(appointmentId).get();
  if (!apptSnap.exists) {
    throw new ServerActionError(404, "Agendamento não encontrado.");
  }

  const appt = apptSnap.data()!;
  if (appt.organizationId !== caller.orgId) {
    throw new ServerActionError(403, "Permissão negada.");
  }
  const isStaff = caller.role === "owner" || caller.role === "trainer";
  const isOwningTutor =
    caller.role === "tutor" && caller.tutorId && appt.tutorId === caller.tutorId;
  if (!isStaff && !isOwningTutor) {
    throw new ServerActionError(403, "Permissão negada.");
  }

  const status = String(appt.status ?? "");
  if (status !== "confirmed") {
    const lockId =
      typeof appt.slotLockId === "string" && appt.slotLockId.length > 0
        ? appt.slotLockId
        : appointmentId;
    await db.collection("slotLocks").doc(lockId).delete().catch(() => {});
    if (appt.slotLockId) {
      await apptSnap.ref.update({ slotLockId: null });
    }
  }

  const notifiableStatuses = [
    "reschedule_requested",
    "cancelled",
    "rejected",
    "completed",
  ];
  if (notifiableStatuses.includes(status)) {
    await dispatchDomainNotificationEvent(caller, {
      eventType: `appointment.${status}`,
      entityId: appointmentId,
    }).catch(() => {});
  }

  return { released: status !== "confirmed" };
}

type PreferenceCategory =
  | "appointmentReminders"
  | "taskReminders"
  | "videoFeedbackAlerts"
  | "reviewAlerts";

async function listActiveStaffUserIds(orgId: string): Promise<string[]> {
  const db = getAdminDb();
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
  const db = getAdminDb();
  const tutorSnap = await db.collection("tutors").doc(tutorId).get();
  if (!tutorSnap.exists) return null;
  const uid = tutorSnap.data()?.userId;
  return typeof uid === "string" && uid.length > 0 ? uid : null;
}

async function dispatchUserNotificationIdempotent(params: {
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
  const db = getAdminDb();
  const prefSnap = await db.collection("notificationPreferences").doc(params.userId).get();
  const pref = prefSnap.exists ? prefSnap.data() : null;

  if (pref && pref[params.category] === false) {
    return;
  }

  const safeDocId = `${params.type}_${params.entityId}_${params.userId}`
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 120);

  const notifRef = db.collection("notifications").doc(safeDocId);
  const existing = await notifRef.get();
  if (existing.exists) {
    return;
  }

  const now = FieldValue.serverTimestamp();
  const allowInApp = !pref || pref.inAppEnabled !== false;
  const allowPush = !pref || pref.pushEnabled !== false;

  if (allowInApp) {
    await notifRef.set({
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
        const res = await getMessaging(getAdminApp()).sendEachForMulticast({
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
        // Sem credenciais FCM válidas em dev local, mantém aviso in-app sem erro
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

export async function dispatchDomainNotificationEvent(
  caller: AuthenticatedCaller,
  input: { eventType: string; entityId: string }
): Promise<void> {
  const db = getAdminDb();
  const orgId = caller.orgId;
  if (!orgId || !input.entityId) return;

  const { eventType, entityId } = input;

  if (eventType.startsWith("appointment.")) {
    const snap = await db.collection("appointments").doc(entityId).get();
    const data = snap.data();
    if (!snap.exists || !data || data.organizationId !== orgId) return;

    if (eventType === "appointment.pending") {
      const staffIds = await listActiveStaffUserIds(orgId);
      const targets = staffIds.filter((uid) => uid !== caller.uid);
      await Promise.all(
        targets.map((uid) =>
          dispatchUserNotificationIdempotent({
            orgId,
            userId: uid,
            type: "appointment.pending",
            title: "Nova solicitação de agendamento",
            body: "Um tutor solicitou um novo horário na agenda.",
            link: "/admin/agenda",
            entityType: "appointments",
            entityId,
            category: "appointmentReminders",
          })
        )
      );
      return;
    }

    if (eventType === "appointment.tutor_reschedule_requested") {
      const staffIds = await listActiveStaffUserIds(orgId);
      const targets = staffIds.filter((uid) => uid !== caller.uid);
      await Promise.all(
        targets.map((uid) =>
          dispatchUserNotificationIdempotent({
            orgId,
            userId: uid,
            type: "appointment.tutor_reschedule_requested",
            title: "Pedido de troca de horário",
            body: "Um cliente solicitou alterar o horário de um atendimento. Revise na agenda.",
            link: "/admin/agenda",
            entityType: "appointments",
            entityId: `${entityId}_${Date.now()}`,
            category: "appointmentReminders",
          })
        )
      );
      return;
    }

    const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
    if (eventType === "appointment.cancelled") {
      const staffIds = await listActiveStaffUserIds(orgId);
      await Promise.all([
        ...staffIds
          .filter((uid) => uid !== caller.uid)
          .map((uid) =>
            dispatchUserNotificationIdempotent({
              orgId,
              userId: uid,
              type: "appointment.cancelled",
              title: "Atendimento cancelado",
              body: "Um agendamento foi alterado para cancelado.",
              link: "/admin/agenda",
              entityType: "appointments",
              entityId,
              category: "appointmentReminders",
            })
          ),
        ...(tutorUid && tutorUid !== caller.uid
          ? [
              dispatchUserNotificationIdempotent({
                orgId,
                userId: tutorUid,
                type: "appointment.cancelled",
                title: "Atendimento cancelado",
                body: "Um agendamento na sua agenda foi cancelado.",
                link: "/tutor/agendamentos",
                entityType: "appointments",
                entityId,
                category: "appointmentReminders",
              }),
            ]
          : []),
      ]);
      return;
    }

    if (!tutorUid) return;
    const map: Record<string, { title: string; body: string; link: string }> = {
      "appointment.confirmed": {
        title: "Atendimento confirmado",
        body: "Seu horário foi confirmado pelo adestrador.",
        link: "/tutor/agendamentos",
      },
      "appointment.reschedule_requested": {
        title: "Proposta de reagendamento",
        body: "O adestrador sugeriu um ajuste no horário solicitado.",
        link: "/tutor/agendamentos",
      },
      "appointment.reschedule_approved": {
        title: "Troca de horário aprovada",
        body: "Seu pedido de troca de horário foi confirmado pelo adestrador.",
        link: "/tutor/agendamentos",
      },
      "appointment.reschedule_rejected": {
        title: "Horário original mantido",
        body: "O adestrador manteve o horário original do seu atendimento. Veja detalhes na agenda.",
        link: "/tutor/agendamentos",
      },
      "appointment.rejected": {
        title: "Solicitação de horário não aprovada",
        body: "Verifique observações e escolha outro horário disponível.",
        link: "/tutor/agendamentos",
      },
      "appointment.completed": {
        title: "Atendimento concluído",
        body: "Conte como foi a sessão registrando sua avaliação do adestrador.",
        link: "/tutor/avaliacoes",
      },
    };
    const msg = map[eventType];
    if (!msg) return;

    await dispatchUserNotificationIdempotent({
      orgId,
      userId: tutorUid,
      type: eventType,
      title: msg.title,
      body: msg.body,
      link: msg.link,
      entityType: "appointments",
      entityId,
      category: "appointmentReminders",
    });
    return;
  }

  if (eventType.startsWith("task.")) {
    const snap = await db.collection("taskAssignments").doc(entityId).get();
    const data = snap.data();
    if (!snap.exists || !data || data.organizationId !== orgId) return;
    const taskTitle =
      typeof data.title === "string" && data.title.trim()
        ? data.title.trim()
        : "Tarefa de treino";

    if (eventType === "task.assigned") {
      const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
      if (!tutorUid) return;
      await dispatchUserNotificationIdempotent({
        orgId,
        userId: tutorUid,
        type: "task.assigned",
        title: "Nova tarefa atribuída",
        body: `${taskTitle} está disponível para o seu cão.`,
        link: "/tutor/tarefas",
        entityType: "taskAssignments",
        entityId,
        category: "taskReminders",
      });
      return;
    }

    if (eventType === "task.submitted") {
      const staffIds = await listActiveStaffUserIds(orgId);
      await Promise.all(
        staffIds.map((uid) =>
          dispatchUserNotificationIdempotent({
            orgId,
            userId: uid,
            type: "task.submitted",
            title: "Tarefa enviada para avaliação",
            body: `${taskTitle} aguarda revisão da equipe.`,
            link: "/admin/tarefas",
            entityType: "taskAssignments",
            entityId,
            category: "taskReminders",
          })
        )
      );
      return;
    }

    if (eventType === "task.approved" || eventType === "task.needs_revision") {
      const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
      if (!tutorUid) return;
      await dispatchUserNotificationIdempotent({
        orgId,
        userId: tutorUid,
        type: eventType,
        title:
          eventType === "task.approved"
            ? "Tarefa aprovada!"
            : "Ajuste solicitado na tarefa",
        body:
          eventType === "task.approved"
            ? `Parabéns! A entrega de "${taskTitle}" foi aprovada.`
            : `O adestrador pediu um novo envio em "${taskTitle}".`,
        link: "/tutor/tarefas",
        entityType: "taskAssignments",
        entityId,
        category: "taskReminders",
      });
      return;
    }
  }

  if (eventType.startsWith("video.")) {
    const snap = await db.collection("videoSubmissions").doc(entityId).get();
    const data = snap.data();
    if (!snap.exists || !data || data.organizationId !== orgId) return;
    const videoTitle =
      typeof data.title === "string" && data.title.trim()
        ? data.title.trim()
        : "Vídeo de treino";

    if (eventType === "video.submitted") {
      const staffIds = await listActiveStaffUserIds(orgId);
      await Promise.all(
        staffIds
          .filter((uid) => uid !== caller.uid)
          .map((uid) =>
            dispatchUserNotificationIdempotent({
              orgId,
              userId: uid,
              type: "video.submitted",
              title: "Novo vídeo privado recebido",
              body: `O vídeo "${videoTitle}" aguarda análise técnica.`,
              link: "/admin/videos",
              entityType: "videoSubmissions",
              entityId,
              category: "videoFeedbackAlerts",
            })
          )
      );
      return;
    }

    if (eventType === "video.reviewed") {
      const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
      if (!tutorUid) return;
      await dispatchUserNotificationIdempotent({
        orgId,
        userId: tutorUid,
        type: "video.reviewed",
        title: "Feedback disponível no seu vídeo",
        body: `O adestrador analisou "${videoTitle}" e deixou orientações.`,
        link: "/tutor/evolucao",
        entityType: "videoSubmissions",
        entityId,
        category: "videoFeedbackAlerts",
      });
      return;
    }
  }

  if (eventType === "review.created") {
    const snap = await db.collection("trainerReviews").doc(entityId).get();
    const data = snap.data();
    if (!snap.exists || !data || data.organizationId !== orgId) return;
    const rating = Number(data.overallRating ?? 0);
    const staffIds = await listActiveStaffUserIds(orgId);
    await Promise.all(
      staffIds.map((uid) =>
        dispatchUserNotificationIdempotent({
          orgId,
          userId: uid,
          type: "review.created",
          title: "Nova avaliação de atendimento",
          body: `Um tutor avaliou a sessão com nota ${rating}/5.`,
          link: "/admin/avaliacoes-adestrador",
          entityType: "trainerReviews",
          entityId,
          category: "reviewAlerts",
        })
      )
    );
    return;
  }

  if (eventType === "review.responded") {
    const snap = await db.collection("reviewResponses").doc(entityId).get();
    const data = snap.data();
    if (!snap.exists || !data || data.organizationId !== orgId) return;
    const tutorUid = await getTutorLinkedUserId(data.tutorId as string | undefined);
    if (!tutorUid) return;
    await dispatchUserNotificationIdempotent({
      orgId,
      userId: tutorUid,
      type: "review.responded",
      title: "Resposta à sua avaliação",
      body: "O adestrador respondeu ao seu feedback de atendimento.",
      link: "/tutor/avaliacoes",
      entityType: "reviewResponses",
      entityId,
      category: "reviewAlerts",
    });
  }
}
