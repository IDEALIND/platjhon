import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { callServerApi, notifyDomainEvent } from "@/lib/firebase/server-api";
import {
  RECIFE_TIMEZONE,
  recifeDateTimeToDate,
} from "@/lib/utils/recife-time";
import type {
  AppointmentRequestFormValues,
  AvailabilityRuleFormValues,
  BlockedDateFormValues,
} from "@/lib/validators/scheduling";
import type {
  AppointmentRecord,
  AppointmentStatus,
  AvailabilityRuleRecord,
  BlockedDateRecord,
  SlotLockRecord,
} from "@/types/scheduling";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchAvailabilityRules(
  orgId: string
): Promise<AvailabilityRuleRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "availabilityRules"),
      where("organizationId", "==", orgId),
      orderBy("dayOfWeek", "asc"),
      orderBy("startTime", "asc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AvailabilityRuleRecord, "id">),
  }));
}

export async function saveAvailabilityRule(params: {
  orgId: string;
  actorUid: string;
  data: AvailabilityRuleFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "availabilityRules"));

  await setDoc(docRef, {
    organizationId: params.orgId,
    trainerUid: params.orgId,
    dayOfWeek: params.data.dayOfWeek,
    startTime: params.data.startTime,
    endTime: params.data.endTime,
    slotDurationMinutes: params.data.slotDurationMinutes,
    bufferMinutes: params.data.bufferMinutes,
    modalities: params.data.modalities,
    validFrom: cleanOptional(params.data.validFrom),
    validUntil: cleanOptional(params.data.validUntil),
    isActive: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function saveAvailabilityRulesBatch(params: {
  orgId: string;
  actorUid: string;
  daysOfWeek: number[];
  data: Omit<AvailabilityRuleFormValues, "dayOfWeek">;
}): Promise<number> {
  const uniqueDays = Array.from(new Set(params.daysOfWeek)).filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6
  );
  if (uniqueDays.length === 0) return 0;

  const db = getFirebaseDb();
  const batch = writeBatch(db);
  for (const dayOfWeek of uniqueDays) {
    const docRef = doc(collection(db, "availabilityRules"));
    batch.set(docRef, {
      organizationId: params.orgId,
      trainerUid: params.orgId,
      dayOfWeek,
      startTime: params.data.startTime,
      endTime: params.data.endTime,
      slotDurationMinutes: params.data.slotDurationMinutes,
      bufferMinutes: params.data.bufferMinutes,
      modalities: params.data.modalities,
      validFrom: cleanOptional(params.data.validFrom),
      validUntil: cleanOptional(params.data.validUntil),
      isActive: true,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return uniqueDays.length;
}

export async function seedDefaultAvailabilityRules(params: {
  orgId: string;
  actorUid: string;
}): Promise<number> {
  const existing = await fetchAvailabilityRules(params.orgId);
  if (existing.length > 0) return 0;

  const db = getFirebaseDb();
  const batch = writeBatch(db);
  // Segunda (1) a Sexta (5): 08:00-12:00 e 14:00-18:00
  const days = [1, 2, 3, 4, 5];
  let count = 0;

  for (const dayOfWeek of days) {
    for (const [startTime, endTime] of [
      ["08:00", "12:00"],
      ["14:00", "18:00"],
    ] as const) {
      const refDoc = doc(collection(db, "availabilityRules"));
      batch.set(refDoc, {
        organizationId: params.orgId,
        trainerUid: params.orgId,
        dayOfWeek,
        startTime,
        endTime,
        slotDurationMinutes: 60,
        bufferMinutes: 15,
        modalities: ["in_person", "online"],
        isActive: true,
        createdByUid: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }

  await batch.commit();
  return count;
}

export async function deleteAvailabilityRule(ruleId: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "availabilityRules", ruleId));
}

export async function fetchBlockedDates(
  orgId: string
): Promise<BlockedDateRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "blockedDates"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<BlockedDateRecord, "id">),
  }));
}

export async function createBlockedDate(params: {
  orgId: string;
  actorUid: string;
  data: BlockedDateFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "blockedDates"));

  const startAt =
    !params.data.allDay && params.data.startTime
      ? Timestamp.fromDate(
        recifeDateTimeToDate(params.data.date, params.data.startTime)
      )
      : null;
  const endAt =
    !params.data.allDay && params.data.endTime
      ? Timestamp.fromDate(
        recifeDateTimeToDate(params.data.date, params.data.endTime)
      )
      : null;

  await setDoc(docRef, {
    organizationId: params.orgId,
    trainerUid: params.orgId,
    date: params.data.date,
    startAt,
    endAt,
    allDay: params.data.allDay,
    reason: cleanOptional(params.data.reason),
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function deleteBlockedDate(blockId: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, "blockedDates", blockId));
}

export async function fetchOrgSlotLocks(
  orgId: string
): Promise<SlotLockRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "slotLocks"),
      where("organizationId", "==", orgId),
      orderBy("startAt", "asc"),
      limit(200)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<SlotLockRecord, "id">),
  }));
}

export async function fetchAppointmentsList(params: {
  orgId: string;
  tutorId?: string | null;
  dogId?: string | null;
  statusFilter?: AppointmentStatus | "all";
}): Promise<AppointmentRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  if (params.dogId && params.dogId !== "all") {
    constraints.push(where("dogId", "==", params.dogId));
    constraints.push(orderBy("startAt", "desc"));
  } else if (params.tutorId) {
    constraints.push(orderBy("startAt", "desc"));
  } else if (params.statusFilter && params.statusFilter !== "all") {
    constraints.push(where("status", "==", params.statusFilter));
    constraints.push(orderBy("startAt", "asc"));
  } else {
    constraints.push(orderBy("startAt", "asc"));
  }
  constraints.push(limit(150));

  const snap = await getDocs(
    query(collection(db, "appointments"), ...constraints)
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AppointmentRecord, "id">),
  }));
}

export async function requestAppointment(params: {
  orgId: string;
  actorUid: string;
  data: AppointmentRequestFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "appointments"));

  const startDate = recifeDateTimeToDate(
    params.data.dateStr,
    params.data.startTime
  );
  const endDate = recifeDateTimeToDate(params.data.dateStr, params.data.endTime);

  await setDoc(docRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    dogId: params.data.dogId,
    serviceId: cleanOptional(params.data.serviceId),
    trainerUid: params.orgId,
    modality: params.data.modality,
    status: "pending",
    startAt: Timestamp.fromDate(startDate),
    endAt: Timestamp.fromDate(endDate),
    timezone: RECIFE_TIMEZONE,
    locationNotes: cleanOptional(params.data.locationNotes),
    meetingUrl: cleanOptional(params.data.meetingUrl),
    tutorNotes: cleanOptional(params.data.tutorNotes),
    staffNotes: null,
    cancelReason: null,
    cancelledByUid: null,
    slotLockId: null,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  void notifyDomainEvent("appointment.pending", docRef.id);
  return docRef.id;
}

export async function confirmAppointmentViaServer(params: {
  appointmentId: string;
  meetingUrl?: string | null;
  locationNotes?: string | null;
  staffNotes?: string | null;
  recurrence?: {
    daysOfWeek: number[];
    untilDateStr: string;
  } | null;
}): Promise<{
  slotLockId: string;
  createdCount: number;
  skippedDates: string[];
}> {
  const result = await callServerApi<{
    appointmentId: string;
    slotLockId: string;
    status: string;
    createdCount?: number;
    skippedDates?: string[];
  }>("/api/server/appointments/confirm", params);

  return {
    slotLockId: result.slotLockId,
    createdCount: result.createdCount ?? 1,
    skippedDates: result.skippedDates ?? [],
  };
}

export async function requestTutorRescheduleViaServer(params: {
  appointmentId: string;
  requestedStartIso: string;
  requestedEndIso: string;
  reason?: string | null;
}): Promise<void> {
  await callServerApi("/api/server/appointments/reschedule", {
    action: "request",
    ...params,
  });
}

export async function resolveRescheduleRequestViaServer(params: {
  appointmentId: string;
  decision: "approve" | "reject";
  staffNotes?: string | null;
}): Promise<void> {
  await callServerApi("/api/server/appointments/reschedule", {
    action: params.decision,
    appointmentId: params.appointmentId,
    staffNotes: params.staffNotes ?? null,
  });
}

export async function createClientScheduleViaServer(params: {
  tutorId: string;
  dogId: string;
  modality: "in_person" | "online";
  startTime: string;
  durationMinutes: number;
  daysOfWeek: number[];
  startDateStr: string;
  untilDateStr: string;
  locationNotes?: string | null;
  staffNotes?: string | null;
}): Promise<{
  createdCount: number;
  skippedDates: string[];
  recurrenceGroupId: string;
}> {
  return callServerApi<{
    createdCount: number;
    skippedDates: string[];
    recurrenceGroupId: string;
  }>("/api/server/appointments/schedule-client", params);
}

export async function updateConfirmedDetailsByStaff(params: {
  appointmentId: string;
  meetingUrl?: string | null;
  locationNotes?: string | null;
  staffNotes?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "appointments", params.appointmentId), {
    meetingUrl: cleanOptional(params.meetingUrl),
    locationNotes: cleanOptional(params.locationNotes),
    staffNotes: cleanOptional(params.staffNotes),
    updatedAt: serverTimestamp(),
  });
}

export async function transitionAppointmentByStaff(params: {
  appointmentId: string;
  actorUid: string;
  nextStatus:
  | "reschedule_requested"
  | "completed"
  | "cancelled"
  | "rejected"
  | "no_show";
  staffNotes?: string | null;
  cancelReason?: string | null;
  newStartAt?: Date;
  newEndAt?: Date;
}): Promise<void> {
  const db = getFirebaseDb();
  const patch: Record<string, unknown> = {
    status: params.nextStatus,
    updatedAt: serverTimestamp(),
  };
  if (params.staffNotes !== undefined) {
    patch.staffNotes = cleanOptional(params.staffNotes);
  }
  if (params.nextStatus === "cancelled" || params.nextStatus === "rejected") {
    patch.cancelReason = cleanOptional(params.cancelReason);
    patch.cancelledByUid = params.actorUid;
  }
  if (
    params.nextStatus === "reschedule_requested" &&
    params.newStartAt &&
    params.newEndAt
  ) {
    patch.startAt = Timestamp.fromDate(params.newStartAt);
    patch.endAt = Timestamp.fromDate(params.newEndAt);
  }

  await updateDoc(doc(db, "appointments", params.appointmentId), patch);
  await callServerApi("/api/server/appointments/sync-lock", {
    appointmentId: params.appointmentId,
  }).catch(() => { });
}

export async function cancelAppointmentByTutor(params: {
  appointmentId: string;
  cancelReason?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "appointments", params.appointmentId), {
    status: "cancelled",
    cancelReason: cleanOptional(params.cancelReason),
    updatedAt: serverTimestamp(),
  });
  await callServerApi("/api/server/appointments/sync-lock", {
    appointmentId: params.appointmentId,
  }).catch(() => { });
}
