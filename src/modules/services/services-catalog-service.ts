import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type {
  ServiceAssignmentFormValues,
  ServiceFormValues,
} from "@/lib/validators/tasks-services";
import type {
  ServiceAssignmentRecord,
  ServiceAssignmentStatus,
  ServiceRecord,
} from "@/types/tasks-services";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePriceCents(input?: string | null): number | null {
  if (!input || input.trim() === "") return null;
  const numeric = Number(input.trim().replace(",", "."));
  if (Number.isNaN(numeric) || numeric < 0) return null;
  return Math.round(numeric * 100);
}

export async function fetchServices(params: {
  orgId: string;
  onlyActive?: boolean;
}): Promise<ServiceRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.onlyActive) {
    constraints.push(where("isActive", "==", true));
  }
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(100));

  const snap = await getDocs(query(collection(db, "services"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ServiceRecord, "id">),
  }));
}

export async function saveService(params: {
  orgId: string;
  actorUid: string;
  existing?: ServiceRecord | null;
  data: ServiceFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const serviceRef = params.existing
    ? doc(db, "services", params.existing.id)
    : doc(collection(db, "services"));

  const priceCents = parsePriceCents(params.data.referencePriceBrl);
  const payload = {
    name: params.data.name.trim(),
    description: cleanOptional(params.data.description),
    modality: params.data.modality,
    durationMinutes: Number(params.data.durationMinutes),
    priceCents,
    currency: priceCents != null ? "BRL" : null,
    allowTutorRequest: params.data.allowTutorRequest,
    isActive: params.existing ? params.existing.isActive : true,
    updatedAt: serverTimestamp(),
  };

  if (params.existing) {
    await updateDoc(serviceRef, payload);
  } else {
    await setDoc(serviceRef, {
      organizationId: params.orgId,
      ...payload,
      imageUrl: null,
      imagePath: null,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });
  }

  return serviceRef.id;
}

export async function toggleServiceActive(
  serviceId: string,
  isActive: boolean
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "services", serviceId), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchServiceAssignments(params: {
  orgId: string;
  tutorId?: string | null;
  statusFilter?: ServiceAssignmentStatus | "all";
}): Promise<ServiceAssignmentRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  } else if (params.statusFilter && params.statusFilter !== "all") {
    constraints.push(where("status", "==", params.statusFilter));
  }
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(100));

  const snap = await getDocs(
    query(collection(db, "serviceAssignments"), ...constraints)
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ServiceAssignmentRecord, "id">),
  }));
}

export async function createServiceAssignment(params: {
  orgId: string;
  actorUid: string;
  service: ServiceRecord;
  isTutorRequest: boolean;
  data: ServiceAssignmentFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "serviceAssignments"));

  await setDoc(docRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    dogId: cleanOptional(params.data.dogId),
    serviceId: params.service.id,
    serviceName: params.service.name,
    modality: params.service.modality,
    status: params.isTutorRequest ? "requested" : params.data.status,
    notes: cleanOptional(params.data.notes),
    staffNotes: params.isTutorRequest ? null : cleanOptional(params.data.staffNotes),
    requestedByUid: params.actorUid,
    priceCents: params.isTutorRequest ? null : (params.service.priceCents ?? null),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function updateServiceAssignmentStatusByStaff(params: {
  assignmentId: string;
  status: ServiceAssignmentStatus;
  staffNotes?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "serviceAssignments", params.assignmentId), {
    status: params.status,
    staffNotes: cleanOptional(params.staffNotes),
    updatedAt: serverTimestamp(),
  });
}
