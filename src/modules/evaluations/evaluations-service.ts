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
import { parseRecifeDateToTimestamp } from "@/lib/utils/formatters";
import type { PaginatedResult } from "@/modules/crm/crm-service";
import {
  validateEvaluationAttachmentFile,
  type EvaluationCriterionFormValues,
  type EvaluationFormValues,
  type EvaluationTemplateFormValues,
} from "@/lib/validators/evaluations";
import {
  DEFAULT_BEHAVIOR_CRITERIA,
  type BehavioralEvaluationRecord,
  type EvaluationAttachment,
  type EvaluationCriterionRecord,
  type EvaluationTemplateRecord,
} from "@/types/evaluations";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchEvaluationCriteria(
  orgId: string
): Promise<EvaluationCriterionRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "evaluationCriteria"),
      where("organizationId", "==", orgId),
      orderBy("orderIndex", "asc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<EvaluationCriterionRecord, "id">),
  }));
}

export async function seedDefaultEvaluationCriteria(params: {
  orgId: string;
  actorUid: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const existing = await fetchEvaluationCriteria(params.orgId);
  if (existing.length > 0) return;

  const batch = writeBatch(db);
  const createdIds: string[] = [];

  DEFAULT_BEHAVIOR_CRITERIA.forEach((criterion, index) => {
    const docRef = doc(collection(db, "evaluationCriteria"));
    createdIds.push(docRef.id);
    batch.set(docRef, {
      organizationId: params.orgId,
      templateId: null,
      name: criterion.name,
      description: criterion.description,
      category: criterion.category,
      orderIndex: index,
      minScore: 1,
      maxScore: 5,
      isActive: true,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const tplRef = doc(collection(db, "evaluationTemplates"));
  batch.set(tplRef, {
    organizationId: params.orgId,
    name: "Avaliação Comportamental Completa",
    description: "Modelo oficial com os 10 critérios fundamentais da JHON DOG TRAINER.",
    criteriaIds: createdIds,
    isDefault: true,
    isActive: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function createEvaluationCriterion(params: {
  orgId: string;
  actorUid: string;
  orderIndex: number;
  data: EvaluationCriterionFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "evaluationCriteria"));

  await setDoc(docRef, {
    organizationId: params.orgId,
    templateId: null,
    name: params.data.name.trim(),
    description: cleanOptional(params.data.description),
    category: cleanOptional(params.data.category) ?? "Personalizado",
    orderIndex: Math.min(200, Math.max(0, params.orderIndex)),
    minScore: 1,
    maxScore: 5,
    isActive: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function toggleEvaluationCriterionActive(
  criterionId: string,
  isActive: boolean
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "evaluationCriteria", criterionId), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchEvaluationTemplates(
  orgId: string
): Promise<EvaluationTemplateRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "evaluationTemplates"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(50)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<EvaluationTemplateRecord, "id">),
  }));
}

export async function createEvaluationTemplate(params: {
  orgId: string;
  actorUid: string;
  data: EvaluationTemplateFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "evaluationTemplates"));

  await setDoc(docRef, {
    organizationId: params.orgId,
    name: params.data.name.trim(),
    description: cleanOptional(params.data.description),
    criteriaIds: params.data.criteriaIds.slice(0, 20),
    isDefault: false,
    isActive: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function fetchEvaluationsPage(params: {
  orgId: string;
  dogIdFilter?: string;
  tutorIdFilter?: string;
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<BehavioralEvaluationRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 12;

  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorIdFilter) {
    constraints.push(where("tutorId", "==", params.tutorIdFilter));
  }
  if (params.dogIdFilter) {
    constraints.push(where("dogId", "==", params.dogIdFilter));
  }
  constraints.push(orderBy("evaluatedAt", "desc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "evaluations"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BehavioralEvaluationRecord, "id">),
    })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchDogEvaluations(params: {
  orgId: string;
  dogId: string;
  tutorId?: string | null;
}): Promise<BehavioralEvaluationRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(where("dogId", "==", params.dogId));
  constraints.push(orderBy("evaluatedAt", "desc"));
  constraints.push(limit(50));

  const snap = await getDocs(query(collection(db, "evaluations"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<BehavioralEvaluationRecord, "id">),
  }));
}

export interface PendingAttachmentUpload {
  file: File;
  caption?: string;
}

async function uploadSingleEvalAttachment(params: {
  orgId: string;
  tutorId: string;
  evalId: string;
  item: PendingAttachmentUpload;
  onProgress?: (percent: number) => void;
}): Promise<EvaluationAttachment> {
  const check = validateEvaluationAttachmentFile(params.item.file);
  if ("error" in check) {
    throw new Error(check.error);
  }

  const safeName = params.item.file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const storagePath = `organizations/${params.orgId}/tutors/${params.tutorId}/evaluations/${params.evalId}/${Date.now()}-${safeName}`;
  const uploaded = await uploadScopedMediaFile({
    orgId: params.orgId,
    scope: "evaluations",
    storagePath,
    file: params.item.file,
    fileName: params.item.file.name,
    contentType: params.item.file.type,
    tutorId: params.tutorId,
    onProgress: params.onProgress,
  });

  return {
    url: uploaded.url,
    storagePath: uploaded.storagePath,
    mediaType: check.mediaType,
    caption: cleanOptional(params.item.caption),
  };
}

export async function createBehavioralEvaluation(params: {
  orgId: string;
  actorUid: string;
  evaluatorName?: string | null;
  data: EvaluationFormValues;
  attachments?: PendingAttachmentUpload[];
  onUploadProgress?: (completedCount: number, totalCount: number, currentFilePercent: number) => void;
}): Promise<string> {
  const db = getFirebaseDb();
  const evalRef = doc(collection(db, "evaluations"));

  const files = (params.attachments ?? []).slice(0, 10);
  const uploadedAttachments: EvaluationAttachment[] = [];

  for (let i = 0; i < files.length; i++) {
    const uploaded = await uploadSingleEvalAttachment({
      orgId: params.orgId,
      tutorId: params.data.tutorId,
      evalId: evalRef.id,
      item: files[i],
      onProgress: (pct) => params.onUploadProgress?.(i, files.length, pct),
    });
    uploadedAttachments.push(uploaded);
  }

  const scoresSum = params.data.scores.reduce((acc, s) => acc + s.score, 0);
  const overallScore = Number((scoresSum / params.data.scores.length).toFixed(2));
  const evaluatedAt =
    parseRecifeDateToTimestamp(params.data.evaluatedAtDate) ?? Timestamp.now();

  await setDoc(evalRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    dogId: params.data.dogId,
    templateId: cleanOptional(params.data.templateId),
    templateName: cleanOptional(params.data.templateName),
    overallScore,
    scores: params.data.scores.map((item) => ({
      criterionId: item.criterionId,
      criterionName: item.criterionName.trim(),
      score: item.score,
      notes: cleanOptional(item.notes),
    })),
    summary: cleanOptional(params.data.summary),
    recommendations: cleanOptional(params.data.recommendations),
    attachments: uploadedAttachments,
    evaluatedAt,
    evaluatorUid: params.actorUid,
    evaluatorName: cleanOptional(params.evaluatorName),
    createdAt: serverTimestamp(),
  });

  return evalRef.id;
}
