import type { Timestamp } from "firebase/firestore";

export interface OrganizationBookingSettings {
  slotDurationMinutes?: number | null;
  bufferMinutes?: number | null;
  maxAdvanceDays?: number | null;
  minNoticeHours?: number | null;
  allowTutorRequest?: boolean | null;
  autoConfirm?: boolean | null;
  workingDays?: number[] | null;
}

export interface OrganizationNotificationSettings {
  emailReminders?: boolean | null;
  pushReminders?: boolean | null;
  reminderHoursBefore?: number | null;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  slug?: string | null;
  tradeName?: string | null;
  tagline?: string | null;
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  timezone: string;
  logoUrl?: string | null;
  logoPath?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  bookingSettings?: OrganizationBookingSettings | null;
  notificationSettings?: OrganizationNotificationSettings | null;
  status?: "active" | "suspended" | "trial" | null;
  plan?: "starter" | "pro" | "enterprise" | null;
  ownerUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrganizationMemberRecord {
  id: string;
  organizationId: string;
  userId: string;
  role: "owner" | "trainer" | "tutor";
  status: "active" | "inactive" | "suspended";
  tutorId?: string | null;
  displayName?: string | null;
  email?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuditLogRecord {
  id: string;
  organizationId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetCollection?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: Timestamp | null;
}

export interface AutomationExecutionRecord {
  id: string;
  organizationId: string;
  triggerType: string;
  targetUserId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  inAppCreated?: boolean | null;
  pushSentCount?: number | null;
  status: string;
  createdAt?: Timestamp | null;
}

export interface PeriodActivityBucket {
  label: string;
  dateStr: string;
  appointments: number;
  tasksCompleted: number;
  evaluations: number;
  videos: number;
}

export interface DashboardAnalyticsBundle {
  awaitingVideosCount: number;
  reviewsCount: number;
  averageReviewRating: number | null;
  series7d: PeriodActivityBucket[];
  series30d: PeriodActivityBucket[];
  series90d: PeriodActivityBucket[];
}

export interface ConsolidatedReportRow {
  tutorsTotal: number;
  tutorsActive: number;
  dogsTotal: number;
  dogsActive: number;
  evaluationsTotal: number;
  evaluationsAvgScore: number | null;
  plansTotal: number;
  plansActive: number;
  plansAvgProgress: number;
  tasksAssignedTotal: number;
  tasksApproved: number;
  tasksSubmitted: number;
  tasksOverdueOrRevision: number;
  appointmentsTotal: number;
  appointmentsConfirmed: number;
  appointmentsCompleted: number;
  appointmentsCancelledOrRejected: number;
  videosTotal: number;
  videosAwaitingReview: number;
  videosReviewed: number;
  reviewsTotal: number;
  reviewsAverage: number | null;
  servicesActiveCount: number;
  serviceRequestsTotal: number;
  topServices: { title: string; count: number }[];
  recentDogsProgress: {
    id: string;
    name: string;
    breed: string;
    latestEvalScore: number | null;
  }[];
  series30d: PeriodActivityBucket[];
}
