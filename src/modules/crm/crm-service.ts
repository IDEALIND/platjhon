import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { uploadScopedMediaFile } from "@/lib/firebase/media-upload";
import { callServerApi } from "@/lib/firebase/server-api";
import {
  parseRecifeDateToTimestamp,
  parseTagsList,
} from "@/lib/utils/formatters";
import {
  formatTimeRecife,
  getDateStrRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import {
  ALLOWED_DOG_PHOTO_TYPES,
  MAX_DOG_PHOTO_BYTES,
  type DogFormValues,
  type DogHealthRecordFormValues,
  type TutorAccessFormValues,
  type TutorFormValues,
  type TutorSelfContactValues,
} from "@/lib/validators/crm";
import type {
  AdminCrmMetrics,
  DashboardAgendaItem,
  DogHealthRecord,
  DogRecord,
  DogStatus,
  RecentActivityItem,
  TutorRecord,
  TutorStatus,
} from "@/types/crm";
import type { AppointmentRecord } from "@/types/scheduling";

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchTutorsPage(params: {
  orgId: string;
  statusFilter?: TutorStatus | "all";
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<TutorRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 12;

  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];

  if (params.statusFilter && params.statusFilter !== "all") {
    constraints.push(where("status", "==", params.statusFilter));
  }

  constraints.push(orderBy("createdAt", "desc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "tutors"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorRecord, "id">) })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchTutorsDirectory(orgId: string): Promise<TutorRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "tutors"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(200)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorRecord, "id">) }));
}

export async function fetchTutorById(tutorId: string): Promise<TutorRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "tutors", tutorId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<TutorRecord, "id">) };
}

export async function createTutor(params: {
  orgId: string;
  actorUid: string;
  data: TutorFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const newRef = doc(collection(db, "tutors"));

  await setDoc(newRef, {
    organizationId: params.orgId,
    userId: null,
    name: params.data.name.trim(),
    email: cleanOptional(params.data.email)?.toLowerCase() ?? null,
    phone: cleanOptional(params.data.phone),
    whatsapp: cleanOptional(params.data.whatsapp),
    address: cleanOptional(params.data.address),
    city: cleanOptional(params.data.city),
    state: cleanOptional(params.data.state),
    zipCode: cleanOptional(params.data.zipCode),
    documentNumber: cleanOptional(params.data.documentNumber),
    emergencyContact: cleanOptional(params.data.emergencyContact),
    notes: cleanOptional(params.data.notes),
    status: params.data.status,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return newRef.id;
}

export async function updateTutor(params: {
  tutorId: string;
  data: TutorFormValues;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "tutors", params.tutorId), {
    name: params.data.name.trim(),
    email: cleanOptional(params.data.email)?.toLowerCase() ?? null,
    phone: cleanOptional(params.data.phone),
    whatsapp: cleanOptional(params.data.whatsapp),
    address: cleanOptional(params.data.address),
    city: cleanOptional(params.data.city),
    state: cleanOptional(params.data.state),
    zipCode: cleanOptional(params.data.zipCode),
    documentNumber: cleanOptional(params.data.documentNumber),
    emergencyContact: cleanOptional(params.data.emergencyContact),
    notes: cleanOptional(params.data.notes),
    status: params.data.status,
    updatedAt: serverTimestamp(),
  });
}

export async function updateTutorContactSelf(params: {
  tutorId: string;
  data: TutorSelfContactValues;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "tutors", params.tutorId), {
    phone: cleanOptional(params.data.phone),
    whatsapp: cleanOptional(params.data.whatsapp),
    address: cleanOptional(params.data.address),
    updatedAt: serverTimestamp(),
  });
}

export async function setTutorArchiveStatus(tutorId: string, archived: boolean): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "tutors", tutorId), {
    status: archived ? "archived" : "active",
    updatedAt: serverTimestamp(),
  });
}

export async function createTutorPortalAccess(params: {
  tutorId: string;
  data: TutorAccessFormValues;
}): Promise<{ uid: string; memberId: string }> {
  const result = await callServerApi<{
    uid: string;
    memberId: string;
    role: string;
    orgId: string;
  }>("/api/server/provision-user", {
    role: "tutor",
    tutorId: params.tutorId,
    email: params.data.email.trim().toLowerCase(),
    displayName: params.data.displayName.trim(),
    temporaryPassword: params.data.temporaryPassword,
  });

  return {
    uid: result.uid,
    memberId: result.memberId,
  };
}

export async function fetchDogsPage(params: {
  orgId: string;
  tutorIdFilter?: string;
  statusFilter?: DogStatus | "all";
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<DogRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 12;

  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];

  if (params.tutorIdFilter) {
    constraints.push(where("tutorId", "==", params.tutorIdFilter));
  } else if (params.statusFilter && params.statusFilter !== "all") {
    constraints.push(where("status", "==", params.statusFilter));
  }

  constraints.push(orderBy("createdAt", "desc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "dogs"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({ id: d.id, ...(d.data() as Omit<DogRecord, "id">) })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchDogsByTutor(params: {
  orgId: string;
  tutorId: string;
}): Promise<DogRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "dogs"),
      where("organizationId", "==", params.orgId),
      where("tutorId", "==", params.tutorId),
      orderBy("createdAt", "desc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DogRecord, "id">) }));
}

export async function fetchDogById(dogId: string): Promise<DogRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "dogs", dogId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<DogRecord, "id">) };
}

export function validateDogPhotoFile(file: File): string | null {
  if (!ALLOWED_DOG_PHOTO_TYPES.includes(file.type)) {
    return "Formato inválido. Envie imagem JPEG, PNG ou WebP.";
  }
  if (file.size > MAX_DOG_PHOTO_BYTES) {
    return "A foto excede o limite de 10 MB.";
  }
  return null;
}

async function uploadDogPhoto(params: {
  orgId: string;
  tutorId: string;
  dogId: string;
  file: File;
}): Promise<{ photoUrl: string; photoPath: string }> {
  const validationError = validateDogPhotoFile(params.file);
  if (validationError) {
    throw new Error(validationError);
  }

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const photoPath = `organizations/${params.orgId}/tutors/${params.tutorId}/dogs/${params.dogId}/${Date.now()}-${safeName}`;
  const uploaded = await uploadScopedMediaFile({
    orgId: params.orgId,
    scope: "dogs",
    storagePath: photoPath,
    file: params.file,
    fileName: params.file.name,
    contentType: params.file.type,
    tutorId: params.tutorId,
  });
  return { photoUrl: uploaded.url, photoPath: uploaded.storagePath };
}

function buildDogPayloadFields(data: DogFormValues) {
  const ageYears =
    data.ageYears && data.ageYears.trim() !== ""
      ? Number(data.ageYears.trim().replace(",", "."))
      : null;
  const ageMonths =
    ageYears != null && Number.isFinite(ageYears)
      ? Math.min(360, Math.max(0, Math.round(ageYears * 12)))
      : null;
  const weightKg =
    data.weightKg && data.weightKg.trim() !== ""
      ? Number(data.weightKg.trim().replace(",", "."))
      : null;

  return {
    name: data.name.trim(),
    breed: cleanOptional(data.breed),
    sex: data.sex,
    size: data.size,
    birthDate: parseRecifeDateToTimestamp(data.birthDate),
    ageMonths,
    weightKg,
    neutered: data.neutered,
    temperament: cleanOptional(data.temperament),
    behaviorHistory: cleanOptional(data.behaviorHistory),
    fears: parseTagsList(data.fearsText ?? "", 10),
    triggers: parseTagsList(data.triggersText ?? "", 10),
    difficulties: parseTagsList(data.difficultiesText ?? "", 10),
    behaviorGoals: parseTagsList(data.behaviorGoalsText ?? "", 10),
    allergies: cleanOptional(data.allergies),
    medications: cleanOptional(data.medications),
    medicalNotes: cleanOptional(data.medicalNotes),
    observations: cleanOptional(data.observations),
    status: data.status,
  };
}

export async function createDog(params: {
  orgId: string;
  actorUid: string;
  data: DogFormValues;
  photoFile?: File | null;
}): Promise<string> {
  const db = getFirebaseDb();
  const dogRef = doc(collection(db, "dogs"));

  let photoUrl: string | null = null;
  let photoPath: string | null = null;
  if (params.photoFile) {
    const uploaded = await uploadDogPhoto({
      orgId: params.orgId,
      tutorId: params.data.tutorId,
      dogId: dogRef.id,
      file: params.photoFile,
    });
    photoUrl = uploaded.photoUrl;
    photoPath = uploaded.photoPath;
  }

  await setDoc(dogRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    ...buildDogPayloadFields(params.data),
    photoUrl,
    photoPath,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return dogRef.id;
}

export async function updateDog(params: {
  orgId: string;
  tutorId: string;
  dogId: string;
  data: DogFormValues;
  photoFile?: File | null;
}): Promise<void> {
  const db = getFirebaseDb();
  const updates: Record<string, unknown> = {
    ...buildDogPayloadFields(params.data),
    updatedAt: serverTimestamp(),
  };

  if (params.photoFile) {
    const uploaded = await uploadDogPhoto({
      orgId: params.orgId,
      tutorId: params.tutorId,
      dogId: params.dogId,
      file: params.photoFile,
    });
    updates.photoUrl = uploaded.photoUrl;
    updates.photoPath = uploaded.photoPath;
  }

  await updateDoc(doc(db, "dogs", params.dogId), updates);
}

export async function setDogArchiveStatus(dogId: string, archived: boolean): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "dogs", dogId), {
    status: archived ? "archived" : "active",
    updatedAt: serverTimestamp(),
  });
}

export async function fetchDogHealthRecords(params: {
  orgId: string;
  dogId: string;
  tutorId?: string | null;
}): Promise<DogHealthRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(where("dogId", "==", params.dogId));
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(50));

  const snap = await getDocs(query(collection(db, "dogHealthRecords"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<DogHealthRecord, "id">),
  }));
}

export async function createDogHealthRecord(params: {
  orgId: string;
  tutorId: string;
  dogId: string;
  actorUid: string;
  data: DogHealthRecordFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const recordRef = doc(collection(db, "dogHealthRecords"));

  await setDoc(recordRef, {
    organizationId: params.orgId,
    tutorId: params.tutorId,
    dogId: params.dogId,
    recordType: params.data.recordType,
    title: params.data.title.trim(),
    description: cleanOptional(params.data.description),
    veterinarian: cleanOptional(params.data.veterinarian),
    clinicName: cleanOptional(params.data.clinicName),
    administeredAt: parseRecifeDateToTimestamp(params.data.administeredAt),
    nextDueAt: parseRecifeDateToTimestamp(params.data.nextDueAt),
    attachmentUrl: null,
    attachmentPath: null,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return recordRef.id;
}

export async function fetchAdminCrmMetrics(orgId: string): Promise<AdminCrmMetrics> {
  const db = getFirebaseDb();

  const [
    tutorsCountSnap,
    dogsCountSnap,
    activePlansCountSnap,
    pendingTasksSnap,
    inProgressTasksSnap,
    revisionTasksSnap,
    submittedTasksSnap,
    approvedTasksSnap,
    confirmedApptsSnap,
    pendingApptsSnap,
    rescheduleApptsSnap,
    upcomingApptsSnap,
    recentTutorsSnap,
    recentDogsSnap,
  ] = await Promise.all([
    getCountFromServer(
      query(collection(db, "tutors"), where("organizationId", "==", orgId))
    ),
    getCountFromServer(
      query(collection(db, "dogs"), where("organizationId", "==", orgId))
    ),
    getCountFromServer(
      query(
        collection(db, "trainingPlans"),
        where("organizationId", "==", orgId),
        where("status", "==", "active")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", orgId),
        where("status", "==", "pending")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", orgId),
        where("status", "==", "in_progress")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", orgId),
        where("status", "==", "needs_revision")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", orgId),
        where("status", "==", "submitted")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", orgId),
        where("status", "==", "approved")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "appointments"),
        where("organizationId", "==", orgId),
        where("status", "==", "confirmed")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "appointments"),
        where("organizationId", "==", orgId),
        where("status", "==", "pending")
      )
    ),
    getCountFromServer(
      query(
        collection(db, "appointments"),
        where("organizationId", "==", orgId),
        where("status", "==", "reschedule_requested")
      )
    ),
    getDocs(
      query(
        collection(db, "appointments"),
        where("organizationId", "==", orgId),
        orderBy("startAt", "asc"),
        limit(40)
      )
    ),
    getDocs(
      query(
        collection(db, "tutors"),
        where("organizationId", "==", orgId),
        orderBy("createdAt", "desc"),
        limit(50)
      )
    ),
    getDocs(
      query(
        collection(db, "dogs"),
        where("organizationId", "==", orgId),
        orderBy("createdAt", "desc"),
        limit(50)
      )
    ),
  ]);

  const tutorNames: Record<string, string> = {};
  for (const d of recentTutorsSnap.docs) {
    tutorNames[d.id] = (d.data().name as string) ?? "Tutor";
  }
  const dogNames: Record<string, string> = {};
  for (const d of recentDogsSnap.docs) {
    dogNames[d.id] = (d.data().name as string) ?? "Cão";
  }

  const todayStr = getRecifeTodayStr();
  let todayAppointmentsCount = 0;
  const agendaAppointments: DashboardAgendaItem[] = [];

  for (const docSnap of upcomingApptsSnap.docs) {
    const a = docSnap.data() as Omit<AppointmentRecord, "id">;
    const dateStr = getDateStrRecife(a.startAt);
    const isActionable =
      a.status === "confirmed" ||
      a.status === "pending" ||
      a.status === "reschedule_requested";
    if (!isActionable) continue;

    if (dateStr === todayStr) {
      todayAppointmentsCount += 1;
    }

    agendaAppointments.push({
      id: docSnap.id,
      dogId: a.dogId,
      dogName: dogNames[a.dogId] ?? "Cão",
      tutorName: tutorNames[a.tutorId] ?? "Tutor",
      modality: a.modality,
      status: a.status,
      startTimeLabel: `${dateStr === todayStr ? "Hoje" : dateStr.slice(8, 10) + "/" + dateStr.slice(5, 7)} · ${formatTimeRecife(a.startAt)}`,
      dateStrRecife: dateStr,
    });
  }

  const activities: RecentActivityItem[] = [
    ...recentTutorsSnap.docs.slice(0, 4).map((d) => {
      const data = d.data() as Omit<TutorRecord, "id">;
      return {
        id: `tutor-${d.id}`,
        kind: "tutor" as const,
        title: `Tutor: ${data.name}`,
        subtitle: data.email || data.whatsapp || "Cadastro registrado",
        href: `/admin/clientes/${d.id}`,
        createdAt: data.createdAt ?? null,
      };
    }),
    ...recentDogsSnap.docs.slice(0, 4).map((d) => {
      const data = d.data() as Omit<DogRecord, "id">;
      return {
        id: `dog-${d.id}`,
        kind: "dog" as const,
        title: `Cão: ${data.name}`,
        subtitle: data.breed || "Prontuário criado",
        href: `/admin/caes/${d.id}`,
        createdAt: data.createdAt ?? null,
      };
    }),
  ].sort((a, b) => {
    const tA = a.createdAt?.toMillis() ?? 0;
    const tB = b.createdAt?.toMillis() ?? 0;
    return tB - tA;
  });

  const pendingTasksCount =
    pendingTasksSnap.data().count +
    inProgressTasksSnap.data().count +
    revisionTasksSnap.data().count +
    submittedTasksSnap.data().count;

  return {
    tutorsCount: tutorsCountSnap.data().count,
    dogsCount: dogsCountSnap.data().count,
    activePlansCount: activePlansCountSnap.data().count,
    pendingTasksCount,
    submittedTasksCount: submittedTasksSnap.data().count,
    completedTasksCount: approvedTasksSnap.data().count,
    todayAppointmentsCount,
    pendingAppointmentsCount:
      pendingApptsSnap.data().count + rescheduleApptsSnap.data().count,
    confirmedAppointmentsCount: confirmedApptsSnap.data().count,
    agendaAppointments,
    recentActivities: activities.slice(0, 6),
  };
}

export async function deleteTutorViaServer(tutorId: string): Promise<void> {
  await callServerApi("/api/server/tutors/delete", { tutorId });
}
