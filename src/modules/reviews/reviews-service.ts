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
import { notifyDomainEvent } from "@/lib/firebase/server-api";
import type {
  ReviewReportFormValues,
  ReviewResponseFormValues,
  TrainerReviewFormValues,
} from "@/lib/validators/reviews";
import type { AppointmentRecord } from "@/types/scheduling";
import type {
  ReviewReportRecord,
  ReviewReportStatus,
  ReviewResponseRecord,
  TrainerReviewRecord,
} from "@/types/reviews";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchTrainerReviews(params: {
  orgId: string;
  tutorId?: string | null;
}): Promise<TrainerReviewRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(150));

  const snap = await getDocs(
    query(collection(db, "trainerReviews"), ...constraints)
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TrainerReviewRecord, "id">),
  }));
}

export async function fetchReviewResponses(params: {
  orgId: string;
  tutorId?: string | null;
}): Promise<ReviewResponseRecord[]> {
  const db = getFirebaseDb();
  const constraints: QueryConstraint[] = [
    where("organizationId", "==", params.orgId),
  ];
  if (params.tutorId) {
    constraints.push(where("tutorId", "==", params.tutorId));
  }
  constraints.push(orderBy("createdAt", "desc"));
  constraints.push(limit(150));

  const snap = await getDocs(
    query(collection(db, "reviewResponses"), ...constraints)
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ReviewResponseRecord, "id">),
  }));
}

export async function fetchReviewReports(
  orgId: string
): Promise<ReviewReportRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "reviewReports"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(100)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ReviewReportRecord, "id">),
  }));
}

export async function submitTrainerReview(params: {
  orgId: string;
  tutorId: string;
  actorUid: string;
  appointment: AppointmentRecord;
  data: TrainerReviewFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  // reviewId == appointmentId garante exatamente 1 avaliação por atendimento concluído
  const reviewRef = doc(db, "trainerReviews", params.appointment.id);

  await setDoc(reviewRef, {
    organizationId: params.orgId,
    tutorId: params.tutorId,
    appointmentId: params.appointment.id,
    trainerUid: cleanOptional(params.appointment.trainerUid),
    serviceId: cleanOptional(params.appointment.serviceId),
    overallRating: params.data.overallRating,
    punctualityRating: params.data.punctualityRating,
    clarityRating: params.data.clarityRating,
    careRating: params.data.careRating,
    comment: cleanOptional(params.data.comment),
    wouldRecommend: params.data.wouldRecommend,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
  });

  void notifyDomainEvent("review.created", reviewRef.id);
  return reviewRef.id;
}

export async function saveReviewResponse(params: {
  orgId: string;
  review: TrainerReviewRecord;
  existingResponse?: ReviewResponseRecord | null;
  actorUid: string;
  responderName?: string | null;
  data: ReviewResponseFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  if (params.existingResponse) {
    await updateDoc(doc(db, "reviewResponses", params.existingResponse.id), {
      message: params.data.message.trim(),
      responderName: cleanOptional(params.responderName),
      updatedAt: serverTimestamp(),
    });
    return params.existingResponse.id;
  }

  const resRef = doc(db, "reviewResponses", params.review.id);
  await setDoc(resRef, {
    organizationId: params.orgId,
    tutorId: params.review.tutorId,
    reviewId: params.review.id,
    responderUid: params.actorUid,
    responderName: cleanOptional(params.responderName),
    message: params.data.message.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  void notifyDomainEvent("review.responded", resRef.id);
  return resRef.id;
}

export async function createReviewReport(params: {
  orgId: string;
  reviewId: string;
  actorUid: string;
  data: ReviewReportFormValues;
}): Promise<string> {
  const db = getFirebaseDb();
  const reportRef = doc(collection(db, "reviewReports"));

  await setDoc(reportRef, {
    organizationId: params.orgId,
    reviewId: params.reviewId,
    reportedByUid: params.actorUid,
    reason: params.data.reason,
    details: cleanOptional(params.data.details),
    status: "open",
    resolutionNotes: null,
    resolvedByUid: null,
    resolvedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return reportRef.id;
}

export async function resolveReviewReportByOwner(params: {
  reportId: string;
  actorUid: string;
  status: ReviewReportStatus;
  resolutionNotes?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  const isFinal = params.status === "resolved" || params.status === "dismissed";

  await updateDoc(doc(db, "reviewReports", params.reportId), {
    status: params.status,
    resolutionNotes: cleanOptional(params.resolutionNotes),
    ...(isFinal
      ? { resolvedByUid: params.actorUid, resolvedAt: serverTimestamp() }
      : {}),
    updatedAt: serverTimestamp(),
  });
}
