import type { Timestamp } from "firebase/firestore";

export type TutorStatus = "active" | "inactive" | "invited" | "archived";

export interface TutorRecord {
  id: string;
  organizationId: string;
  userId?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  documentNumber?: string | null;
  emergencyContact?: string | null;
  notes?: string | null;
  status: TutorStatus;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type DogSex = "male" | "female" | "unknown";
export type DogSize = "small" | "medium" | "large" | "giant";
export type DogStatus = "active" | "paused" | "completed" | "archived";

export interface DogRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  name: string;
  breed?: string | null;
  sex?: DogSex | null;
  size?: DogSize | null;
  birthDate?: Timestamp | null;
  ageMonths?: number | null;
  weightKg?: number | null;
  neutered?: boolean | null;
  temperament?: string | null;
  behaviorHistory?: string | null;
  fears?: string[] | null;
  triggers?: string[] | null;
  difficulties?: string[] | null;
  behaviorGoals?: string[] | null;
  allergies?: string | null;
  medications?: string | null;
  medicalNotes?: string | null;
  observations?: string | null;
  photoUrl?: string | null;
  photoPath?: string | null;
  status: DogStatus;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type HealthRecordType =
  | "vaccine"
  | "deworming"
  | "allergy"
  | "medication"
  | "vet_note"
  | "incident"
  | "other";

export interface DogHealthRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  recordType: HealthRecordType;
  title: string;
  description?: string | null;
  veterinarian?: string | null;
  clinicName?: string | null;
  administeredAt?: Timestamp | null;
  nextDueAt?: Timestamp | null;
  attachmentUrl?: string | null;
  attachmentPath?: string | null;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RecentActivityItem {
  id: string;
  kind: "tutor" | "dog";
  title: string;
  subtitle: string;
  href: string;
  createdAt: Timestamp | null;
}

export interface DashboardAgendaItem {
  id: string;
  dogId: string;
  dogName: string;
  tutorName: string;
  modality: "in_person" | "online";
  status: string;
  startTimeLabel: string;
  dateStrRecife: string;
}

export interface AdminCrmMetrics {
  tutorsCount: number;
  dogsCount: number;
  activePlansCount: number;
  pendingTasksCount: number;
  submittedTasksCount: number;
  completedTasksCount: number;
  todayAppointmentsCount: number;
  pendingAppointmentsCount: number;
  confirmedAppointmentsCount: number;
  agendaAppointments: DashboardAgendaItem[];
  recentActivities: RecentActivityItem[];
}
