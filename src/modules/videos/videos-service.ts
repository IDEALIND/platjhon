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
import { uploadScopedMediaFile } from "@/lib/firebase/media-upload";
import { notifyDomainEvent } from "@/lib/firebase/server-api";
import {
  validateVideoSubmissionFile,
  type VideoReviewFormValues,
  type VideoSubmissionFormValues,
} from "@/lib/validators/videos-notifications";
import type {
  VideoSubmissionRecord,
  VideoSubmissionStatus,
} from "@/types/videos-notifications";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchVideoSubmissions(params: {
  orgId: string;
  tutorId?: string | null;
  dogId?: string | null;
  statusFilter?: VideoSubmissionStatus | "all";
}): Promise<VideoSubmissionRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  if (params.dogId && params.dogId !== "all") {
    constraints.push(where("dogId", "==", params.dogId));
  } else if (
    params.statusFilter &&
    params.statusFilter !== "all" &&
    !params.tutorId
  ) {
    constraints.push(where("status", "==", params.statusFilter));
  }
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(100));

  const snap = await getDocs(
    query(collection(db, "videoSubmissions"), ...constraints)
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<VideoSubmissionRecord, "id">),
  }));
}

export async function createVideoSubmission(params: {
  orgId: string;
  actorUid: string;
  isStaffActor: boolean;
  data: VideoSubmissionFormValues;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const err = validateVideoSubmissionFile(params.file);
  if (err) throw new Error(err);

  const db = getFirebaseDb();
  const subRef = doc(collection(db, "videoSubmissions"));

  const safeName = params.file.name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 60);
  const storagePath = `organizations/${params.orgId}/tutors/${params.data.tutorId}/videos/${subRef.id}/${Date.now()}-${safeName}`;
  const uploaded = await uploadScopedMediaFile({
    orgId: params.orgId,
    scope: "videos",
    storagePath,
    file: params.file,
    fileName: params.file.name,
    contentType: params.file.type,
    tutorId: params.data.tutorId,
    onProgress: params.onProgress,
  });
  const videoUrl = uploaded.url;

  await setDoc(subRef, {
    organizationId: params.orgId,
    tutorId: params.data.tutorId,
    dogId: params.data.dogId,
    exerciseId: cleanOptional(params.data.exerciseId),
    assignmentId: null,
    title: params.data.title.trim(),
    tutorNotes: cleanOptional(params.data.tutorNotes),
    storagePath: uploaded.storagePath,
    videoUrl,
    thumbnailUrl: null,
    durationSeconds: null,
    fileSizeBytes: params.file.size,
    mimeType: params.file.type,
    status: "awaiting_review",
    trainerFeedback: null,
    reviewedByUid: null,
    reviewedAt: null,
    uploadedByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  void notifyDomainEvent("video.submitted", subRef.id);
  return subRef.id;
}

export async function reviewVideoSubmissionByStaff(params: {
  submissionId: string;
  actorUid: string;
  data: VideoReviewFormValues;
}): Promise<void> {
  const db = getFirebaseDb();
  const feedback = cleanOptional(params.data.trainerFeedback);
  const needsReviewer =
    params.data.status === "reviewed" || params.data.status === "archived";

  await updateDoc(doc(db, "videoSubmissions", params.submissionId), {
    status: params.data.status,
    trainerFeedback: feedback,
    ...(needsReviewer
      ? {
          reviewedByUid: params.actorUid,
          reviewedAt: serverTimestamp(),
        }
      : {}),
    updatedAt: serverTimestamp(),
  });

  if (params.data.status === "reviewed") {
    void notifyDomainEvent("video.reviewed", params.submissionId);
  }
}
