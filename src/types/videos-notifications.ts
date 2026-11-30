import type { Timestamp } from "firebase/firestore";

export type VideoSubmissionStatus =
  | "awaiting_review"
  | "in_review"
  | "reviewed"
  | "archived";

export interface VideoSubmissionRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  exerciseId?: string | null;
  assignmentId?: string | null;
  title: string;
  tutorNotes?: string | null;
  storagePath: string;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  fileSizeBytes?: number | null;
  mimeType?: "video/mp4" | "video/quicktime" | "video/webm" | null;
  status: VideoSubmissionStatus;
  trainerFeedback?: string | null;
  reviewedByUid?: string | null;
  reviewedAt?: Timestamp | null;
  uploadedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NotificationRecord {
  id: string;
  organizationId: string;
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  read: boolean;
  readAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NotificationPreferencesRecord {
  id: string;
  organizationId: string;
  userId: string;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  appointmentReminders?: boolean | null;
  taskReminders?: boolean | null;
  videoFeedbackAlerts?: boolean | null;
  reviewAlerts?: boolean | null;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const VIDEO_STATUS_LABELS: Record<VideoSubmissionStatus, string> = {
  awaiting_review: "Aguardando análise",
  in_review: "Em análise",
  reviewed: "Analisado",
  archived: "Arquivado",
};
