import type { Timestamp } from "firebase/firestore";

export type ReviewReportReason =
  | "spam"
  | "offensive"
  | "off_topic"
  | "harassment"
  | "inaccurate"
  | "other";

export type ReviewReportStatus =
  | "open"
  | "under_review"
  | "resolved"
  | "dismissed";

export interface TrainerReviewRecord {
  id: string; // == appointmentId
  organizationId: string;
  tutorId: string;
  appointmentId: string;
  trainerUid?: string | null;
  serviceId?: string | null;
  overallRating: number;
  punctualityRating?: number | null;
  clarityRating?: number | null;
  careRating?: number | null;
  comment?: string | null;
  wouldRecommend?: boolean | null;
  createdByUid: string;
  createdAt?: Timestamp | null;
}

export interface ReviewResponseRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  reviewId: string;
  responderUid: string;
  responderName?: string | null;
  message: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReviewReportRecord {
  id: string;
  organizationId: string;
  reviewId: string;
  reportedByUid: string;
  reason: ReviewReportReason;
  details?: string | null;
  status: ReviewReportStatus;
  resolutionNotes?: string | null;
  resolvedByUid?: string | null;
  resolvedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const REPORT_REASON_LABELS: Record<ReviewReportReason, string> = {
  spam: "Conteúdo repetitivo / Spam",
  offensive: "Linguagem ofensiva",
  off_topic: "Fora de contexto",
  harassment: "Assédio ou ameaça",
  inaccurate: "Informação comprovadamente falsa",
  other: "Outro motivo",
};

export const REPORT_STATUS_LABELS: Record<ReviewReportStatus, string> = {
  open: "Aberta",
  under_review: "Em análise",
  resolved: "Resolvida",
  dismissed: "Arquivada",
};
