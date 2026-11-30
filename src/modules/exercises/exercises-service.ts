import {
  collection,
  doc,
  getDoc,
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
import { callServerApi } from "@/lib/firebase/server-api";
import {
  parseRecifeDateToTimestamp,
  parseTagsList,
} from "@/lib/utils/formatters";
import type { PaginatedResult } from "@/modules/crm/crm-service";
import {
  validateExerciseMediaFile,
  type ExerciseCategoryFormValues,
  type ExerciseCompletionFormValues,
  type ExerciseFormValues,
  type TrainingPlanFormValues,
} from "@/lib/validators/exercises";
import {
  STARTER_COMMAND_LIBRARY,
  type ExerciseCategoryRecord,
  type ExerciseCompletionRecord,
  type ExerciseRecord,
  type PlanExerciseRecord,
  type PlanExerciseStatus,
  type TrainingPlanRecord,
  type TrainingPlanStatus,
} from "@/types/exercises";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseStepsLines(input?: string | null): string[] {
  if (!input) return [];
  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 15)
    .map((line) => line.slice(0, 300));
}

export async function fetchExerciseCategories(
  orgId: string
): Promise<ExerciseCategoryRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "exerciseCategories"),
      where("organizationId", "==", orgId),
      orderBy("orderIndex", "asc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseCategoryRecord, "id">),
  }));
}

export async function createExerciseCategory(params: {
  orgId: string;
  actorUid: string;
  orderIndex: number;
  data: ExerciseCategoryFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const docRef = doc(collection(db, "exerciseCategories"));

  await setDoc(docRef, {
    organizationId: params.orgId,
    name: params.data.name.trim(),
    description: cleanOptional(params.data.description),
    color: "#1B4332",
    icon: "dumbbell",
    orderIndex: Math.min(500, Math.max(0, params.orderIndex)),
    isActive: true,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export async function toggleExerciseCategoryActive(
  categoryId: string,
  isActive: boolean
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "exerciseCategories", categoryId), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchExercisesPage(params: {
  orgId: string;
  categoryId?: string;
  onlyActive?: boolean;
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<ExerciseRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 18;

  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.categoryId && params.categoryId !== "all") {
    constraints.push(where("categoryId", "==", params.categoryId));
  } else if (params.onlyActive) {
    constraints.push(where("isActive", "==", true));
  }
  constraints.push(orderBy("createdAt", "desc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "exercises"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ExerciseRecord, "id">),
    })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchActiveExercisesDirectory(
  orgId: string
): Promise<ExerciseRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "exercises"),
      where("organizationId", "==", orgId),
      where("isActive", "==", true),
      orderBy("createdAt", "desc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseRecord, "id">),
  }));
}

async function uploadExerciseMediaBlob(params: {
  orgId: string;
  exerciseId: string;
  blob: Blob;
  fileName: string;
  contentType: string;
  onProgress?: (percent: number) => void;
}): Promise<{ url: string; storagePath: string }> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const storagePath = `organizations/${params.orgId}/exercises/${params.exerciseId}/${Date.now()}-${safeName}`;
  return uploadScopedMediaFile({
    orgId: params.orgId,
    scope: "exercises",
    storagePath,
    file: params.blob,
    fileName: params.fileName,
    contentType: params.contentType,
    onProgress: params.onProgress,
  });
}

export async function saveExercise(params: {
  orgId: string;
  actorUid: string;
  existing?: ExerciseRecord | null;
  data: ExerciseFormValues;
  imageFile?: File | null;
  videoFile?: File | null;
  onUploadProgress?: (label: string) => void;
}): Promise<string> {
  if (params.imageFile) {
    const err = validateExerciseMediaFile(params.imageFile, "image");
    if (err) throw new Error(err);
  }
  if (params.videoFile) {
    const err = validateExerciseMediaFile(params.videoFile, "video");
    if (err) throw new Error(err);
  }

  const db = getFirebaseDb();
  const exerciseRef = params.existing
    ? doc(db, "exercises", params.existing.id)
    : doc(collection(db, "exercises"));

  let imageUrl = params.existing?.imageUrl ?? null;
  let imagePath = params.existing?.imagePath ?? null;
  let videoUrl = params.existing?.videoUrl ?? null;
  let videoPath = params.existing?.videoPath ?? null;

  if (params.imageFile) {
    const uploaded = await uploadExerciseMediaBlob({
      orgId: params.orgId,
      exerciseId: exerciseRef.id,
      blob: params.imageFile,
      fileName: params.imageFile.name,
      contentType: params.imageFile.type,
      onProgress: (pct) => params.onUploadProgress?.(`Enviando imagem (${pct}%)...`),
    });
    imageUrl = uploaded.url;
    imagePath = uploaded.storagePath;
  }

  if (params.videoFile) {
    const uploaded = await uploadExerciseMediaBlob({
      orgId: params.orgId,
      exerciseId: exerciseRef.id,
      blob: params.videoFile,
      fileName: params.videoFile.name,
      contentType: params.videoFile.type,
      onProgress: (pct) => params.onUploadProgress?.(`Enviando vídeo (${pct}%)...`),
    });
    videoUrl = uploaded.url;
    videoPath = uploaded.storagePath;
  }

  const durationMinutes =
    params.data.durationMinutes && params.data.durationMinutes.trim() !== ""
      ? Number(params.data.durationMinutes.trim())
      : null;

  const payload = {
    categoryId: params.data.categoryId,
    title: params.data.title.trim(),
    summary: cleanOptional(params.data.summary),
    instructions: cleanOptional(params.data.instructions),
    difficulty: params.data.difficulty,
    durationMinutes,
    imageUrl,
    imagePath,
    videoUrl,
    videoPath,
    steps: parseStepsLines(params.data.stepsText),
    tags: parseTagsList(params.data.tagsText ?? "", 10).map((t) => t.slice(0, 40)),
    isActive: params.existing ? params.existing.isActive : true,
    updatedAt: serverTimestamp(),
  };

  if (params.existing) {
    await updateDoc(exerciseRef, payload);
  } else {
    await setDoc(exerciseRef, {
      organizationId: params.orgId,
      ...payload,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
    });
  }

  return exerciseRef.id;
}

export async function toggleExerciseActive(
  exerciseId: string,
  isActive: boolean
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "exercises", exerciseId), {
    isActive,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Gera categorias iniciais e importa os 5 comandos essenciais (Senta, Deita, Fica, Junto, Vem)
 * com ilustrações e vídeos demonstrativos armazenados privativamente no Storage da organização.
 */
export async function seedStarterExerciseLibrary(params: {
  orgId: string;
  actorUid: string;
  onProgress?: (label: string) => void;
}): Promise<number> {
  const db = getFirebaseDb();
  const [existingCats, existingExercisesSnap] = await Promise.all([
    fetchExerciseCategories(params.orgId),
    getDocs(
      query(
        collection(db, "exercises"),
        where("organizationId", "==", params.orgId),
        limit(1)
      )
    ),
  ]);

  if (!existingExercisesSnap.empty) {
    return 0;
  }

  const categoryIdByName = new Map<string, string>();
  for (const cat of existingCats) {
    categoryIdByName.set(cat.name.trim().toLowerCase(), cat.id);
  }

  // Cria categorias faltantes primeiro e faz commit para garantir categoryBelongsToOrg()
  const catBatch = writeBatch(db);
  let hasNewCategories = false;
  let orderCounter = existingCats.length;

  for (const item of STARTER_COMMAND_LIBRARY) {
    const key = item.categoryName.trim().toLowerCase();
    if (!categoryIdByName.has(key)) {
      const catRef = doc(collection(db, "exerciseCategories"));
      categoryIdByName.set(key, catRef.id);
      hasNewCategories = true;
      catBatch.set(catRef, {
        organizationId: params.orgId,
        name: item.categoryName,
        description: item.categoryDescription,
        color: "#1B4332",
        icon: "dumbbell",
        orderIndex: Math.min(500, orderCounter++),
        isActive: true,
        createdByUid: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (hasNewCategories) {
    await catBatch.commit();
  }

  let created = 0;
  for (let i = 0; i < STARTER_COMMAND_LIBRARY.length; i++) {
    const item = STARTER_COMMAND_LIBRARY[i];
    const exRef = doc(collection(db, "exercises"));
    const categoryId = categoryIdByName.get(item.categoryName.trim().toLowerCase())!;

    params.onProgress?.(
      `Publicando comando ${i + 1} de ${STARTER_COMMAND_LIBRARY.length}: ${item.title}...`
    );

    let imageUrl: string | null = null;
    let imagePath: string | null = null;
    let videoUrl: string | null = null;
    let videoPath: string | null = null;

    if (typeof window !== "undefined") {
      try {
        const [imgRes, vidRes] = await Promise.all([
          fetch(`/media/commands/${item.slug}.png`),
          fetch(`/media/commands/${item.slug}.mp4`),
        ]);
        if (imgRes.ok) {
          try {
            const imgBlob = await imgRes.blob();
            const uploadedImg = await uploadExerciseMediaBlob({
              orgId: params.orgId,
              exerciseId: exRef.id,
              blob: imgBlob,
              fileName: `${item.slug}.png`,
              contentType: "image/png",
            });
            imageUrl = uploadedImg.url;
            imagePath = uploadedImg.storagePath;
          } catch {
            imageUrl = `${window.location.origin}/media/commands/${item.slug}.png`;
            imagePath = null;
          }
        }
        if (vidRes.ok) {
          try {
            const vidBlob = await vidRes.blob();
            const uploadedVid = await uploadExerciseMediaBlob({
              orgId: params.orgId,
              exerciseId: exRef.id,
              blob: vidBlob,
              fileName: `${item.slug}.mp4`,
              contentType: "video/mp4",
            });
            videoUrl = uploadedVid.url;
            videoPath = uploadedVid.storagePath;
          } catch {
            videoUrl = `${window.location.origin}/media/commands/${item.slug}.mp4`;
            videoPath = null;
          }
        }
      } catch {
        imageUrl = `${window.location.origin}/media/commands/${item.slug}.png`;
        videoUrl = `${window.location.origin}/media/commands/${item.slug}.mp4`;
      }
    }

    await setDoc(exRef, {
      organizationId: params.orgId,
      categoryId,
      title: item.title,
      summary: item.summary,
      instructions: item.instructions,
      difficulty: item.difficulty,
      durationMinutes: item.durationMinutes,
      imageUrl,
      imagePath,
      videoUrl,
      videoPath,
      steps: item.steps,
      tags: item.tags,
      isActive: true,
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created += 1;
  }

  return created;
}

export async function fetchTrainingPlansPage(params: {
  orgId: string;
  tutorId?: string | null;
  dogId?: string | null;
  statusFilter?: TrainingPlanStatus | "all";
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<PaginatedResult<TrainingPlanRecord>> {
  const db = getFirebaseDb();
  const pageSize = params.pageSize ?? 12;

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
  constraints.push(orderBy("createdAt", "desc"));
  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  constraints.push(limit(pageSize + 1));

  const snap = await getDocs(query(collection(db, "trainingPlans"), ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

  return {
    items: pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TrainingPlanRecord, "id">),
    })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function fetchPlanExercises(params: {
  orgId: string;
  planId: string;
  tutorId?: string | null;
}): Promise<PlanExerciseRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(where("planId", "==", params.planId));
  constraints.push(orderBy("orderIndex", "asc"));
  constraints.push(limit(100));

  const snap = await getDocs(query(collection(db, "planExercises"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<PlanExerciseRecord, "id">),
  }));
}

export async function fetchPlanCompletions(params: {
  orgId: string;
  planId: string;
  tutorId?: string | null;
}): Promise<ExerciseCompletionRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(where("planId", "==", params.planId));
  constraints.push(orderBy("completedAt", "desc"));
  constraints.push(limit(150));

  const snap = await getDocs(query(collection(db, "exerciseCompletions"), ...constraints));
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ExerciseCompletionRecord, "id">),
  }));
}

export async function createTrainingPlan(params: {
  orgId: string;
  actorUid: string;
  data: TrainingPlanFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const planRef = doc(collection(db, "trainingPlans"));

  // 1. Cria o documento trainingPlans primeiro (exigido por exists() em planBelongsToDogTutorOrg)
  await setDoc(planRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    dogId: params.data.dogId,
    title: params.data.title.trim(),
    goalSummary: cleanOptional(params.data.goalSummary),
    status: params.data.status,
    progressPercent: 0,
    totalExercises: params.data.items.length,
    completedExercises: 0,
    startDate: parseRecifeDateToTimestamp(params.data.startDate),
    targetEndDate: parseRecifeDateToTimestamp(params.data.targetEndDate),
    notes: cleanOptional(params.data.notes),
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Cria os itens ordenados de planExercises
  const batch = writeBatch(db);
  params.data.items.forEach((item, index) => {
    const itemRef = doc(collection(db, "planExercises"));
    batch.set(itemRef, {
      organizationId: params.orgId,
      tutorId: params.data.tutorId,
      dogId: params.data.dogId,
      planId: planRef.id,
      exerciseId: item.exerciseId,
      title: item.title.trim(),
      instructions: cleanOptional(item.instructions),
      orderIndex: index,
      targetReps: item.targetReps,
      completedReps: 0,
      frequencyLabel: cleanOptional(item.frequencyLabel),
      status: "pending",
      createdByUid: params.actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();
  return planRef.id;
}

export async function updateTrainingPlanStatus(
  planId: string,
  status: TrainingPlanStatus
): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "trainingPlans", planId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function updatePlanExerciseStatusByStaff(params: {
  orgId: string;
  planId: string;
  planExerciseId: string;
  status: PlanExerciseStatus;
}): Promise<void> {
  const db = getFirebaseDb();
  await updateDoc(doc(db, "planExercises", params.planExerciseId), {
    status: params.status,
    updatedAt: serverTimestamp(),
  });

  const [items, completions] = await Promise.all([
    fetchPlanExercises({ orgId: params.orgId, planId: params.planId }),
    fetchPlanCompletions({ orgId: params.orgId, planId: params.planId }),
  ]);

  const counts = new Map<string, number>();
  for (const c of completions) {
    counts.set(c.planExerciseId, (counts.get(c.planExerciseId) ?? 0) + 1);
  }

  const activeItems = items.filter((it) => it.status !== "archived");
  let completedCount = 0;
  let ratioSum = 0;

  for (const it of activeItems) {
    const reps = Math.max(it.completedReps ?? 0, counts.get(it.id) ?? 0);
    const target = it.targetReps && it.targetReps >= 1 ? it.targetReps : 1;
    const isDone = it.status === "mastered" || reps >= target;
    if (isDone) completedCount += 1;
    ratioSum += isDone ? 1 : Math.min(1, reps / target);
  }

  const totalExercises = activeItems.length;
  const progressPercent =
    totalExercises === 0
      ? 0
      : Math.min(100, Math.round((ratioSum / totalExercises) * 100));

  await updateDoc(doc(db, "trainingPlans", params.planId), {
    totalExercises,
    completedExercises: completedCount,
    progressPercent,
    updatedAt: serverTimestamp(),
  });
}

export async function recordExerciseCompletion(params: {
  orgId: string;
  tutorId: string;
  dogId: string;
  planId: string;
  planExerciseId: string;
  exerciseId?: string | null;
  actorUid: string;
  actorRole: "owner" | "trainer" | "tutor";
  data: ExerciseCompletionFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const completionRef = doc(collection(db, "exerciseCompletions"));
  const durationMinutes =
    params.data.durationMinutes && params.data.durationMinutes.trim() !== ""
      ? Number(params.data.durationMinutes.trim())
      : null;

  await setDoc(completionRef, {
    organizationId: params.orgId,
    tutorId: params.tutorId,
    dogId: params.dogId,
    planId: params.planId,
    planExerciseId: params.planExerciseId,
    exerciseId: cleanOptional(params.exerciseId),
    recordedByUid: params.actorUid,
    recordedByRole: params.actorRole,
    notes: cleanOptional(params.data.notes),
    durationMinutes,
    rating: params.data.rating ?? null,
    completedAt: Timestamp.now(),
    createdAt: serverTimestamp(),
  });

  await callServerApi("/api/server/plans/sync-progress", {
    planId: params.planId,
    planExerciseId: params.planExerciseId,
  }).catch(() => {});

  return completionRef.id;
}

export async function fetchExerciseById(
  exerciseId: string
): Promise<ExerciseRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "exercises", exerciseId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ExerciseRecord, "id">) };
}
