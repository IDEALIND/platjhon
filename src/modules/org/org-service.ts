import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { uploadScopedMediaFile } from "@/lib/firebase/media-upload";
import { callServerApi } from "@/lib/firebase/server-api";
import {
  addDaysToDateStr,
  formatShortDayLabelRecife,
  getDateStrRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import {
  validateBrandLogoFile,
  type InviteTrainerFormValues,
  type OrganizationSettingsFormValues,
} from "@/lib/validators/org";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type { BehavioralEvaluationRecord } from "@/types/evaluations";
import type { PlanExerciseRecord, TrainingPlanRecord } from "@/types/exercises";
import type {
  AuditLogRecord,
  AutomationExecutionRecord,
  ConsolidatedReportRow,
  DashboardAnalyticsBundle,
  OrganizationMemberRecord,
  OrganizationRecord,
  PeriodActivityBucket,
} from "@/types/org";
import type { TrainerReviewRecord } from "@/types/reviews";
import type { AppointmentRecord } from "@/types/scheduling";
import {
  isTaskAssignmentOverdue,
  type ServiceAssignmentRecord,
  type ServiceRecord,
  type TaskAssignmentRecord,
} from "@/types/tasks-services";
import type { VideoSubmissionRecord } from "@/types/videos-notifications";

export const ORG_UPDATED_EVENT = "jdt:organization-updated";

function cleanOptional(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function fetchOrganization(
  orgId: string
): Promise<OrganizationRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, "organizations", orgId));
  if (!snap.exists()) return null;
  return {
    id: snap.id,
    ...(snap.data() as Omit<OrganizationRecord, "id">),
  };
}

export async function uploadOrganizationLogo(params: {
  orgId: string;
  file: File;
}): Promise<{ logoUrl: string; logoPath: string }> {
  const err = validateBrandLogoFile(params.file);
  if (err) throw new Error(err);

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const logoPath = `organizations/${params.orgId}/brand/${Date.now()}-${safeName}`;
  const uploaded = await uploadScopedMediaFile({
    orgId: params.orgId,
    scope: "brand",
    storagePath: logoPath,
    file: params.file,
    fileName: params.file.name,
    contentType: params.file.type,
  });

  return { logoUrl: uploaded.url, logoPath: uploaded.storagePath };
}

export async function updateOrganizationSettings(params: {
  orgId: string;
  values: OrganizationSettingsFormValues;
  logoUrl?: string | null;
  logoPath?: string | null;
}): Promise<void> {
  const db = getFirebaseDb();
  const v = params.values;

  const payload: Record<string, unknown> = {
    name: v.name.trim(),
    tradeName: cleanOptional(v.tradeName),
    tagline: cleanOptional(v.tagline),
    description: cleanOptional(v.description),
    email: cleanOptional(v.email),
    phone: cleanOptional(v.phone),
    whatsapp: cleanOptional(v.whatsapp),
    address: cleanOptional(v.address),
    city: cleanOptional(v.city),
    state: cleanOptional(v.state),
    zipCode: cleanOptional(v.zipCode),
    timezone: v.timezone.trim() || "America/Recife",
    primaryColor: cleanOptional(v.primaryColor),
    secondaryColor: cleanOptional(v.secondaryColor),
    bookingSettings: {
      slotDurationMinutes: v.slotDurationMinutes,
      bufferMinutes: v.bufferMinutes,
      maxAdvanceDays: v.maxAdvanceDays,
      minNoticeHours: v.minNoticeHours,
      allowTutorRequest: v.allowTutorRequest,
      autoConfirm: v.autoConfirm,
    },
    notificationSettings: {
      emailReminders: v.emailReminders,
      pushReminders: v.pushReminders,
      reminderHoursBefore: v.reminderHoursBefore,
    },
    updatedAt: serverTimestamp(),
  };

  if (params.logoUrl !== undefined) {
    payload.logoUrl = params.logoUrl;
  }
  if (params.logoPath !== undefined) {
    payload.logoPath = params.logoPath;
  }

  await updateDoc(doc(db, "organizations", params.orgId), payload);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ORG_UPDATED_EVENT));
  }
}

export async function fetchOrganizationMembersWithProfiles(
  orgId: string
): Promise<OrganizationMemberRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "organizationMembers"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(150)
    )
  );

  const members: OrganizationMemberRecord[] = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<OrganizationMemberRecord, "id">),
  }));

  const staffOrNotable = members.slice(0, 60);
  const profileSnaps = await Promise.all(
    staffOrNotable.map((m) =>
      getDoc(doc(db, "profiles", m.userId)).catch(() => null)
    )
  );

  const profileMap: Record<
    string,
    { displayName?: string | null; email?: string | null }
  > = {};
  for (const p of profileSnaps) {
    if (p && p.exists()) {
      const data = p.data();
      profileMap[p.id] = {
        displayName:
          typeof data.displayName === "string" ? data.displayName : null,
        email: typeof data.email === "string" ? data.email : null,
      };
    }
  }

  return members.map((m) => ({
    ...m,
    displayName: profileMap[m.userId]?.displayName ?? null,
    email: profileMap[m.userId]?.email ?? null,
  }));
}

export async function inviteTrainerMember(
  input: InviteTrainerFormValues
): Promise<{ uid: string; memberId: string }> {
  return callServerApi<{ uid: string; memberId: string }>(
    "/api/server/provision-user",
    {
      role: "trainer",
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      temporaryPassword: input.temporaryPassword,
    }
  );
}

export async function fetchAuditLogs(orgId: string): Promise<AuditLogRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "auditLogs"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(60)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AuditLogRecord, "id">),
  }));
}

export async function fetchAutomationExecutions(
  orgId: string
): Promise<AutomationExecutionRecord[]> {
  const db = getFirebaseDb();
  const snap = await getDocs(
    query(
      collection(db, "automationExecutions"),
      where("organizationId", "==", orgId),
      orderBy("createdAt", "desc"),
      limit(60)
    )
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AutomationExecutionRecord, "id">),
  }));
}

function buildDailySeries(params: {
  days: number;
  todayStr: string;
  appointments: AppointmentRecord[];
  tasks: TaskAssignmentRecord[];
  evaluations: BehavioralEvaluationRecord[];
  videos: VideoSubmissionRecord[];
}): PeriodActivityBucket[] {
  const buckets: PeriodActivityBucket[] = [];
  const byDate: Record<string, PeriodActivityBucket> = {};

  for (let i = params.days - 1; i >= 0; i -= 1) {
    const dateStr = addDaysToDateStr(params.todayStr, -i);
    const label =
      params.days <= 10
        ? formatShortDayLabelRecife(dateStr).slice(0, 8)
        : `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`;
    const bucket: PeriodActivityBucket = {
      dateStr,
      label,
      appointments: 0,
      tasksCompleted: 0,
      evaluations: 0,
      videos: 0,
    };
    buckets.push(bucket);
    byDate[dateStr] = bucket;
  }

  for (const a of params.appointments) {
    if (!a.startAt) continue;
    const key = getDateStrRecife(a.startAt);
    if (byDate[key]) byDate[key].appointments += 1;
  }

  for (const t of params.tasks) {
    const refTs = t.reviewedAt ?? t.updatedAt ?? t.createdAt;
    if (t.status === "approved" && refTs) {
      const key = getDateStrRecife(refTs);
      if (byDate[key]) byDate[key].tasksCompleted += 1;
    }
  }

  for (const ev of params.evaluations) {
    if (!ev.evaluatedAt) continue;
    const key = getDateStrRecife(ev.evaluatedAt);
    if (byDate[key]) byDate[key].evaluations += 1;
  }

  for (const v of params.videos) {
    if (!v.createdAt) continue;
    const key = getDateStrRecife(v.createdAt);
    if (byDate[key]) byDate[key].videos += 1;
  }

  return buckets;
}

export async function fetchDashboardAnalytics(
  orgId: string
): Promise<DashboardAnalyticsBundle> {
  const db = getFirebaseDb();
  const [apptsSnap, tasksSnap, evalsSnap, videosSnap, reviewsSnap] =
    await Promise.all([
      getDocs(
        query(
          collection(db, "appointments"),
          where("organizationId", "==", orgId),
          limit(250)
        )
      ),
      getDocs(
        query(
          collection(db, "taskAssignments"),
          where("organizationId", "==", orgId),
          limit(250)
        )
      ),
      getDocs(
        query(
          collection(db, "evaluations"),
          where("organizationId", "==", orgId),
          limit(250)
        )
      ),
      getDocs(
        query(
          collection(db, "videoSubmissions"),
          where("organizationId", "==", orgId),
          limit(250)
        )
      ),
      getDocs(
        query(
          collection(db, "trainerReviews"),
          where("organizationId", "==", orgId),
          limit(250)
        )
      ),
    ]);

  const appointments = apptsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AppointmentRecord, "id">),
  }));
  const tasks = tasksSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TaskAssignmentRecord, "id">),
  }));
  const evaluations = evalsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<BehavioralEvaluationRecord, "id">),
  }));
  const videos = videosSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<VideoSubmissionRecord, "id">),
  }));
  const reviews = reviewsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<TrainerReviewRecord, "id">),
  }));

  const awaitingVideosCount = videos.filter(
    (v) => v.status === "awaiting_review" || v.status === "in_review"
  ).length;

  const averageReviewRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((acc, r) => acc + r.overallRating, 0) / reviews.length
          ).toFixed(1)
        )
      : null;

  const todayStr = getRecifeTodayStr();

  return {
    awaitingVideosCount,
    reviewsCount: reviews.length,
    averageReviewRating,
    series7d: buildDailySeries({
      days: 7,
      todayStr,
      appointments,
      tasks,
      evaluations,
      videos,
    }),
    series30d: buildDailySeries({
      days: 30,
      todayStr,
      appointments,
      tasks,
      evaluations,
      videos,
    }),
    series90d: buildDailySeries({
      days: 90,
      todayStr,
      appointments,
      tasks,
      evaluations,
      videos,
    }),
  };
}

export interface TutorDashboardSummary {
  tasksPendingCount: number;
  pendingExercisesCount: number;
  upcomingAppointmentsCount: number;
  recentTasks: TaskAssignmentRecord[];
  recentVideos: VideoSubmissionRecord[];
}

export async function fetchTutorDashboardSummary(params: {
  orgId: string;
  tutorId: string;
}): Promise<TutorDashboardSummary> {
  const db = getFirebaseDb();
  const [tasksSnap, planExSnap, apptsSnap, videosSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, "taskAssignments"),
        where("organizationId", "==", params.orgId),
        where("tutorId", "==", params.tutorId),
        limit(100)
      )
    ),
    getDocs(
      query(
        collection(db, "planExercises"),
        where("organizationId", "==", params.orgId),
        where("tutorId", "==", params.tutorId),
        limit(100)
      )
    ),
    getDocs(
      query(
        collection(db, "appointments"),
        where("organizationId", "==", params.orgId),
        where("tutorId", "==", params.tutorId),
        limit(100)
      )
    ),
    getDocs(
      query(
        collection(db, "videoSubmissions"),
        where("organizationId", "==", params.orgId),
        where("tutorId", "==", params.tutorId),
        limit(50)
      )
    ),
  ]);

  const tasks = tasksSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TaskAssignmentRecord, "id">),
    }))
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));

  const tasksPendingCount = tasks.filter(
    (t) =>
      t.status === "pending" ||
      t.status === "in_progress" ||
      t.status === "needs_revision"
  ).length;

  const planExercises = planExSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<PlanExerciseRecord, "id">),
  }));
  const pendingExercisesCount = planExercises.filter(
    (pe) =>
      (pe.status === "pending" || pe.status === "in_progress") &&
      (pe.completedReps ?? 0) < (pe.targetReps ?? 1)
  ).length;

  const nowMs = Date.now();
  const appts = apptsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AppointmentRecord, "id">),
  }));
  const upcomingAppointmentsCount = appts.filter(
    (a) =>
      (a.status === "confirmed" || a.status === "pending" || a.status === "reschedule_requested") &&
      (a.startAt?.toMillis() ?? 0) >= nowMs - 3600 * 1000
  ).length;

  const recentVideos = videosSnap.docs
    .map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VideoSubmissionRecord, "id">),
    }))
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
    .slice(0, 4);

  return {
    tasksPendingCount,
    pendingExercisesCount,
    upcomingAppointmentsCount,
    recentTasks: tasks.slice(0, 4),
    recentVideos,
  };
}

export async function fetchConsolidatedReports(
  orgId: string
): Promise<ConsolidatedReportRow> {
  const db = getFirebaseDb();
  const [
    tutorsSnap,
    dogsSnap,
    evalsSnap,
    plansSnap,
    tasksSnap,
    apptsSnap,
    videosSnap,
    reviewsSnap,
    servicesSnap,
    serviceAssignSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, "tutors"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "dogs"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "evaluations"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "trainingPlans"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "taskAssignments"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "appointments"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "videoSubmissions"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "trainerReviews"), where("organizationId", "==", orgId), limit(300))),
    getDocs(query(collection(db, "services"), where("organizationId", "==", orgId), limit(200))),
    getDocs(query(collection(db, "serviceAssignments"), where("organizationId", "==", orgId), limit(300))),
  ]);

  const tutors = tutorsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorRecord, "id">) }));
  const dogs = dogsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DogRecord, "id">) }));
  const evals = evalsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BehavioralEvaluationRecord, "id">) }));
  const plans = plansSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainingPlanRecord, "id">) }));
  const tasks = tasksSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaskAssignmentRecord, "id">) }));
  const appts = apptsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppointmentRecord, "id">) }));
  const videos = videosSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoSubmissionRecord, "id">) }));
  const reviews = reviewsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TrainerReviewRecord, "id">) }));
  const services = servicesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRecord, "id">) }));
  const serviceAssigns = serviceAssignSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ServiceAssignmentRecord, "id">),
  }));

  const evalScores = evals
    .map((e) => e.overallScore)
    .filter((s): s is number => typeof s === "number" && Number.isFinite(s));
  const evaluationsAvgScore =
    evalScores.length > 0
      ? Number((evalScores.reduce((a, b) => a + b, 0) / evalScores.length).toFixed(1))
      : null;

  const plansAvgProgress =
    plans.length > 0
      ? Math.round(
          plans.reduce((acc, p) => acc + (p.progressPercent ?? 0), 0) / plans.length
        )
      : 0;

  const reviewsAvg =
    reviews.length > 0
      ? Number(
          (reviews.reduce((a, r) => a + r.overallRating, 0) / reviews.length).toFixed(1)
        )
      : null;

  const serviceTitleMap: Record<string, string> = {};
  for (const s of services) serviceTitleMap[s.id] = s.name;
  const serviceCounts: Record<string, number> = {};
  for (const a of serviceAssigns) {
    const label = a.serviceName || serviceTitleMap[a.serviceId] || "Serviço";
    serviceCounts[label] = (serviceCounts[label] ?? 0) + 1;
  }
  const topServices = Object.entries(serviceCounts)
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const evalsByDog: Record<string, BehavioralEvaluationRecord[]> = {};
  for (const e of evals) {
    if (!evalsByDog[e.dogId]) evalsByDog[e.dogId] = [];
    evalsByDog[e.dogId].push(e);
  }
  const recentDogsProgress = dogs.slice(0, 8).map((dog) => {
    const dogEvals = (evalsByDog[dog.id] ?? []).sort(
      (a, b) => (b.evaluatedAt?.toMillis() ?? 0) - (a.evaluatedAt?.toMillis() ?? 0)
    );
    return {
      id: dog.id,
      name: dog.name,
      breed: dog.breed || "SRD",
      latestEvalScore: dogEvals[0]?.overallScore ?? null,
    };
  });

  const tasksOverdueOrRevision = tasks.filter(
    (t) => t.status === "needs_revision" || isTaskAssignmentOverdue(t)
  ).length;

  return {
    tutorsTotal: tutors.length,
    tutorsActive: tutors.filter((t) => t.status === "active").length,
    dogsTotal: dogs.length,
    dogsActive: dogs.filter((d) => d.status === "active").length,
    evaluationsTotal: evals.length,
    evaluationsAvgScore,
    plansTotal: plans.length,
    plansActive: plans.filter((p) => p.status === "active").length,
    plansAvgProgress,
    tasksAssignedTotal: tasks.length,
    tasksApproved: tasks.filter((t) => t.status === "approved").length,
    tasksSubmitted: tasks.filter((t) => t.status === "submitted").length,
    tasksOverdueOrRevision,
    appointmentsTotal: appts.length,
    appointmentsConfirmed: appts.filter((a) => a.status === "confirmed").length,
    appointmentsCompleted: appts.filter((a) => a.status === "completed").length,
    appointmentsCancelledOrRejected: appts.filter(
      (a) => a.status === "cancelled" || a.status === "rejected"
    ).length,
    videosTotal: videos.length,
    videosAwaitingReview: videos.filter(
      (v) => v.status === "awaiting_review" || v.status === "in_review"
    ).length,
    videosReviewed: videos.filter((v) => v.status === "reviewed").length,
    reviewsTotal: reviews.length,
    reviewsAverage: reviewsAvg,
    servicesActiveCount: services.filter((s) => s.isActive !== false).length,
    serviceRequestsTotal: serviceAssigns.length,
    topServices,
    recentDogsProgress,
    series30d: buildDailySeries({
      days: 30,
      todayStr: getRecifeTodayStr(),
      appointments: appts,
      tasks,
      evaluations: evals,
      videos,
    }),
  };
}

export function buildConsolidatedReportCsv(report: ConsolidatedReportRow): string {
  const rows: [string, string][] = [
    ["Indicador", "Valor"],
    ["Tutores cadastrados", String(report.tutorsTotal)],
    ["Tutores ativos", String(report.tutorsActive)],
    ["Caes cadastrados", String(report.dogsTotal)],
    ["Caes ativos", String(report.dogsActive)],
    ["Avaliacoes comportamentais", String(report.evaluationsTotal)],
    [
      "Media avaliacoes comportamentais",
      report.evaluationsAvgScore !== null ? String(report.evaluationsAvgScore) : "N/A",
    ],
    ["Planos de treino totais", String(report.plansTotal)],
    ["Planos de treino ativos", String(report.plansActive)],
    ["Progresso medio dos planos (%)", String(report.plansAvgProgress)],
    ["Tarefas atribuidas", String(report.tasksAssignedTotal)],
    ["Tarefas aprovadas", String(report.tasksApproved)],
    ["Tarefas aguardando revisao", String(report.tasksSubmitted)],
    ["Tarefas atrasadas ou em revisao", String(report.tasksOverdueOrRevision)],
    ["Agendamentos totais", String(report.appointmentsTotal)],
    ["Agendamentos confirmados", String(report.appointmentsConfirmed)],
    ["Atendimentos concluidos", String(report.appointmentsCompleted)],
    ["Agendamentos cancelados/recusados", String(report.appointmentsCancelledOrRejected)],
    ["Videos privados enviados", String(report.videosTotal)],
    ["Videos aguardando analise", String(report.videosAwaitingReview)],
    ["Videos analisados", String(report.videosReviewed)],
    ["Avaliacoes recebidas pelo adestrador", String(report.reviewsTotal)],
    [
      "Nota media do adestrador",
      report.reviewsAverage !== null ? String(report.reviewsAverage) : "N/A",
    ],
    ["Servicos ativos no catalogo", String(report.servicesActiveCount)],
    ["Solicitacoes de servicos", String(report.serviceRequestsTotal)],
  ];

  return rows
    .map((r) => r.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\n");
}
