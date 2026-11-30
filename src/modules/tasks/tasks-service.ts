import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { uploadScopedMediaFile } from "@/lib/firebase/media-upload";
import { notifyDomainEvent } from "@/lib/firebase/server-api";
import { parseRecifeDateToTimestamp } from "@/lib/utils/formatters";
import type { PaginatedResult } from "@/modules/crm/crm-service";
import {
  validateTaskProofFile,
  type TaskAssignmentFormValues,
  type TaskReviewFormValues,
  type TaskSubmissionFormValues,
} from "@/lib/validators/tasks-services";
import type {
  TaskAssignmentRecord,
  TaskAssignmentStatus,
  TaskSubmissionRecord,
  TaskTemplateRecord,
} from "@/types/tasks-services";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseDueDateEndOfDay(dateStr: string): Timestamp {
  // Final do dia em America/Recife (UTC-03:00 -> 23:59:59-03:00)
  const parsed = new Date(`${dateStr.trim()}T23:59:59-03:00`);
  if (!Number.isNaN(parsed.getTime())) {
    return Timestamp.fromDate(parsed);
  }
  return parseRecifeDateToTimestamp(dateStr) ?? Timestamp.now();
}

export async function fetchTaskTemplates(
  orgId: string
): Promise<TaskTemplateRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "tasks"),
      where("organizationId", "==", orgId),
      where("isActive", "==", true),
      orderBy("createdAt", "desc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TaskTemplateRecord, "id">),
  }));
}

export async function fetchTaskAssignmentsPage(params: {
  orgId: string;
  tutorId?: string | null;
  dogId?: string | null;
  statusFilter?: TaskAssignmentStatus | "all";
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<TaskAssignmentRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 20;

  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  if (params.dogId && params.dogId !== "all") {
    constraints.push(where("dogId", "==", params.dogId));
  } else if (params.statusFilter && params.statusFilter !== "all" && !params.tutorId) {
    constraints.push(where("status", "==", params.statusFilter));
  }

  constraints.push(orderBy("dueAt", "asc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "taskAssignments"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TaskAssignmentRecord, "id">),
    })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchTaskSubmissions(params: {
  orgId: string;
  assignmentId: string;
  tutorId?: string | null;
}): Promise<TaskSubmissionRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(where("assignmentId", "==", params.assignmentId));
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(50));

  const snap = await getDocs(query(collection(db, "taskSubmissions"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TaskSubmissionRecord, "id">),
  }));
}

export async function assignTaskToDogs(params: {
  orgId: string;
  actorUid: string;
  data: TaskAssignmentFormValues;
}): Promise<string[]> {
  const db = getFirebaseDb();
  let taskId = cleanOptional(params.data.taskId);

  if (params.data.saveAsTemplate && !taskId) {
    const taskRef = doc(collection(db, "tasks"));
    taskId = taskRef.id;
    const estMinutes =
      params.data.estimatedMinutes && params.data.estimatedMinutes.trim() !== ""
        ? Number(params.data.estimatedMinutes.trim())
        : null;

    await setDoc(taskRef, {
      organizationId: params.orgId,
      title: params.data.title.trim(),
      description: cleanOptional(params.data.instructions)?.slice(0, 1000) ?? null,
      instructions: cleanOptional(params.data.instructions),
      category: cleanOptional(params.data.category) ?? "Rotina",
      recurrence: params.data.recurrence,
      requiresProof: params.data.requiresProof,
      estimatedMinutes: estMinutes,
      isActive: true,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const dueAt = parseDueDateEndOfDay(params.data.dueDate);
  const batch = writeBatch(db);
  const createdIds: string[] = [];

  for (const dogId of params.data.dogIds) {
    const assignRef = doc(collection(db, "taskAssignments"));
    createdIds.push(assignRef.id);
    batch.set(assignRef, {
      organizationId: params.orgId,
      tutorId: params.data.tutorId,
      dogId,
      taskId,
      title: params.data.title.trim(),
      instructions: cleanOptional(params.data.instructions),
      recurrence: params.data.recurrence,
      requiresProof: params.data.requiresProof,
      status: "pending",
      dueAt,
      assignedByUid: params.actorUid,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  void Promise.all(createdIds.map((id) => notifyDomainEvent("task.assigned", id)));
  return createdIds;
}

export async function startTaskAssignment(assignmentId: string): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "taskAssignments", assignmentId), {
    status: "in_progress",
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function cancelTaskAssignmentByStaff(
  assignmentId: string
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "taskAssignments", assignmentId), {
    status: "cancelled",
    updatedAt: serverTimestamp(),
  });
}

export async function submitTaskProof(params: {
  orgId: string;
  assignment: TaskAssignmentRecord;
  actorUid: string;
  data: TaskSubmissionFormValues;
  proofFile?: File | null;
  onUploadProgress?: (pct: number) => void;
}): Promise<string> {
  let mediaType: "image" | "video" | "none" = "none";
  let mediaUrl: string | null = null;
  let mediaPath: string | null = null;

  if (params.proofFile) {
    const check = validateTaskProofFile(params.proofFile);
    if ("error" in check) {
      throw new Error(check.error);
    }
    mediaType = check.mediaType;

    const safeName = params.proofFile.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 60);
    mediaPath = `organizations/${params.orgId}/tutors/${params.assignment.tutorId}/tasks/${params.assignment.id}/${Date.now()}-${safeName}`;
    const uploaded = await uploadScopedMediaFile({
      orgId: params.orgId,
      scope: "tasks",
      storagePath: mediaPath,
      file: params.proofFile!,
      fileName: params.proofFile!.name,
      contentType: params.proofFile!.type,
      tutorId: params.assignment.tutorId,
      onProgress: params.onUploadProgress,
    });
    mediaUrl = uploaded.url;
    mediaPath = uploaded.storagePath;
  }

  const db = getFirebaseDb();
  const subRef = doc(collection(db, "taskSubmissions"));

  // 1. Cria comprovação em taskSubmissions (reviewStatus pendente obrigatório para tutor)
  await setDoc(subRef, {
    organizationId: params.orgId,
    tutorId: params.assignment.tutorId,
    dogId: params.assignment.dogId,
    assignmentId: params.assignment.id,
    submittedByUid: params.actorUid,
    notes: cleanOptional(params.data.notes),
    mediaType,
    mediaUrl,
    mediaPath,
    reviewStatus: "pending",
    feedback: null,
    reviewedByUid: null,
    reviewedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Atualiza status da tarefa designada para "submitted" (compatível com regra do tutor)
  await updateDoc(doc(db, "taskAssignments", params.assignment.id), {
    status: "submitted",
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  void notifyDomainEvent("task.submitted", params.assignment.id);
  return subRef.id;
}

export async function reviewTaskAssignmentByStaff(params: {
  assignmentId: string;
  actorUid: string;
  latestPendingSubmissionId?: string | null;
  data: TaskReviewFormValues;
}): Promise<void> {
  const db = getFirebaseDb();
  const feedback = cleanOptional(params.data.reviewNotes);

  await updateDoc(doc(db, "taskAssignments", params.assignmentId), {
    status: params.data.decision,
    reviewedByUid: params.actorUid,
    reviewedAt: serverTimestamp(),
    reviewNotes: feedback,
    updatedAt: serverTimestamp(),
  });

  if (params.latestPendingSubmissionId) {
    await updateDoc(
      doc(db, "taskSubmissions", params.latestPendingSubmissionId),
      {
        reviewStatus: params.data.decision,
        feedback,
        reviewedByUid: params.actorUid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );
  }

  void notifyDomainEvent(`task.${params.data.decision}`, params.assignmentId);
}
