import type { Timestamp } from "firebase/firestore";

export type AppointmentModality = "in_person" | "online";

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "reschedule_requested"
  | "completed"
  | "cancelled"
  | "rejected"
  | "no_show";

export interface AvailabilityRuleRecord {
  id: string;
  organizationId: string;
  trainerUid?: string | null;
  dayOfWeek: number; // 0 (Dom) - 6 (Sáb)
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  slotDurationMinutes: number;
  bufferMinutes?: number | null;
  modalities?: AppointmentModality[] | null;
  validFrom?: string | null; // YYYY-MM-DD (opcional)
  validUntil?: string | null; // YYYY-MM-DD (opcional)
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BlockedDateRecord {
  id: string;
  organizationId: string;
  trainerUid?: string | null;
  date?: string | null; // YYYY-MM-DD
  startAt?: Timestamp | null;
  endAt?: Timestamp | null;
  allDay: boolean;
  reason?: string | null;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppointmentRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  serviceId?: string | null;
  trainerUid?: string | null;
  modality: AppointmentModality;
  status: AppointmentStatus;
  startAt: Timestamp;
  endAt: Timestamp;
  timezone?: string | null;
  locationNotes?: string | null;
  meetingUrl?: string | null;
  tutorNotes?: string | null;
  staffNotes?: string | null;
  cancelReason?: string | null;
  cancelledByUid?: string | null;
  slotLockId?: string | null;
  recurrenceGroupId?: string | null;
  requestedStartAt?: Timestamp | null;
  requestedEndAt?: Timestamp | null;
  rescheduleReason?: string | null;
  rescheduleRequestedBy?: "tutor" | "staff" | null;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SlotLockRecord {
  id: string;
  organizationId: string;
  trainerUid: string;
  appointmentId: string;
  startAt: Timestamp;
  endAt: Timestamp;
  createdAt?: Timestamp | null;
}

export interface AvailableSlot {
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  startDate: Date;
  endDate: Date;
  durationMinutes: number;
  trainerUid?: string | null;
}

export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  reschedule_requested: "Reagendamento solicitado",
  completed: "Concluído",
  cancelled: "Cancelado",
  rejected: "Recusado",
  no_show: "Não compareceu",
};

export const APPOINTMENT_MODALITY_LABELS: Record<AppointmentModality, string> = {
  in_person: "Presencial",
  online: "Online",
};
