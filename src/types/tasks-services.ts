import type { Timestamp } from "firebase/firestore";

export type TaskRecurrence = "once" | "daily" | "weekly" | "custom";

export type TaskAssignmentStatus =
  | "pending"
  | "in_progress"
  | "submitted"
  | "approved"
  | "needs_revision"
  | "cancelled";

export type TaskSubmissionMediaType = "image" | "video" | "none";
export type TaskSubmissionReviewStatus = "pending" | "approved" | "needs_revision";

export interface TaskTemplateRecord {
  id: string;
  organizationId: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  category?: string | null;
  recurrence?: TaskRecurrence | null;
  requiresProof?: boolean | null;
  estimatedMinutes?: number | null;
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TaskAssignmentRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  taskId?: string | null;
  title: string;
  instructions?: string | null;
  recurrence?: TaskRecurrence | null;
  requiresProof?: boolean | null;
  status: TaskAssignmentStatus;
  dueAt: Timestamp;
  startedAt?: Timestamp | null;
  submittedAt?: Timestamp | null;
  reviewedAt?: Timestamp | null;
  reviewedByUid?: string | null;
  reviewNotes?: string | null;
  assignedByUid?: string | null;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TaskSubmissionRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  assignmentId: string;
  submittedByUid: string;
  notes?: string | null;
  mediaType?: TaskSubmissionMediaType | null;
  mediaUrl?: string | null;
  mediaPath?: string | null;
  reviewStatus: TaskSubmissionReviewStatus;
  feedback?: string | null;
  reviewedByUid?: string | null;
  reviewedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ServiceModality = "in_person" | "online" | "hybrid";
export type ServiceAssignmentStatus =
  | "requested"
  | "approved"
  | "active"
  | "completed"
  | "rejected"
  | "cancelled";

export interface ServiceRecord {
  id: string;
  organizationId: string;
  name: string;
  description?: string | null;
  modality: ServiceModality;
  durationMinutes: number;
  priceCents?: number | null;
  currency?: "BRL" | "USD" | "EUR" | null;
  imageUrl?: string | null;
  imagePath?: string | null;
  isActive: boolean;
  allowTutorRequest?: boolean | null;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ServiceAssignmentRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId?: string | null;
  serviceId: string;
  serviceName?: string | null;
  modality?: ServiceModality | null;
  status: ServiceAssignmentStatus;
  notes?: string | null;
  staffNotes?: string | null;
  requestedByUid?: string | null;
  priceCents?: number | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function isTaskAssignmentOverdue(task: TaskAssignmentRecord): boolean {
  if (
    task.status !== "pending" &&
    task.status !== "in_progress" &&
    task.status !== "needs_revision"
  ) {
    return false;
  }
  const dueMs = task.dueAt?.toMillis?.();
  if (!dueMs) return false;
  return dueMs < Date.now();
}
