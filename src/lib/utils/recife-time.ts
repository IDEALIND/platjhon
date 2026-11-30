import type { Timestamp } from "firebase/firestore";
import type {
  AppointmentModality,
  AvailabilityRuleRecord,
  AvailableSlot,
  BlockedDateRecord,
  SlotLockRecord,
} from "@/types/scheduling";

export const RECIFE_TIMEZONE = "America/Recife";

export function getRecifeTodayStr(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: RECIFE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function getDateStrRecife(value: Timestamp | Date): string {
  const date = value instanceof Date ? value : value.toDate();
  return getRecifeTodayStr(date);
}

export function formatTimeRecife(value: Timestamp | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : value.toDate();
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: RECIFE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T12:00:00-03:00`);
  base.setUTCDate(base.getUTCDate() + days);
  return getRecifeTodayStr(base);
}

/**
 * Gera todas as datas (YYYY-MM-DD) entre startDateStr e untilDateStr (inclusive)
 * cujos dias da semana pertençam a daysOfWeek (0=Dom..6=Sáb), limitadas a maxOccurrences.
 */
export function generateRecurringDatesRecife(params: {
  startDateStr: string;
  untilDateStr: string;
  daysOfWeek: number[];
  maxOccurrences?: number;
}): string[] {
  const { startDateStr, untilDateStr, daysOfWeek, maxOccurrences = 60 } = params;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDateStr) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(untilDateStr) ||
    untilDateStr < startDateStr ||
    daysOfWeek.length === 0
  ) {
    return [];
  }

  const daySet = new Set(daysOfWeek);
  const results: string[] = [];
  let cursor = startDateStr;
  let guard = 0;

  while (cursor <= untilDateStr && results.length < maxOccurrences && guard < 366) {
    if (daySet.has(getDayOfWeekRecife(cursor))) {
      results.push(cursor);
    }
    cursor = addDaysToDateStr(cursor, 1);
    guard += 1;
  }

  return results;
}

export function getDayOfWeekRecife(dateStr: string): number {
  const date = new Date(`${dateStr}T12:00:00-03:00`);
  // Como -03:00 está fixo no meio-dia local, getUTCDay() corresponde ao dia local exato em Recife
  return date.getUTCDay();
}

export function formatShortDayLabelRecife(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00-03:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: RECIFE_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

export function recifeDateTimeToDate(dateStr: string, hhmm: string): Date {
  return new Date(`${dateStr.trim()}T${hhmm.trim()}:00-03:00`);
}

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToHhmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function computeAvailableSlotsForDate(params: {
  dateStr: string;
  modality: AppointmentModality;
  rules: AvailabilityRuleRecord[];
  blockedDates: BlockedDateRecord[];
  slotLocks: SlotLockRecord[];
  now?: Date;
  durationMinutesOverride?: number;
}): AvailableSlot[] {
  const { dateStr, modality, rules, blockedDates, slotLocks } = params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return [];

  const nowMs = (params.now ?? new Date()).getTime();
  const dayOfWeek = getDayOfWeekRecife(dateStr);

  // Checa bloqueio de dia inteiro
  const isAllDayBlocked = blockedDates.some(
    (b) => b.allDay && b.date === dateStr
  );
  if (isAllDayBlocked) return [];

  const partialBlocks = blockedDates
    .filter((b) => !b.allDay && b.startAt && b.endAt)
    .map((b) => ({
      startMs: b.startAt!.toMillis(),
      endMs: b.endAt!.toMillis(),
    }));

  const lockRanges = slotLocks.map((lock) => ({
    startMs: lock.startAt.toMillis(),
    endMs: lock.endAt.toMillis(),
  }));

  const activeRules = rules
    .filter((r) => {
      if (!r.isActive || r.dayOfWeek !== dayOfWeek) return false;
      if (r.validFrom && dateStr < r.validFrom) return false;
      if (r.validUntil && dateStr > r.validUntil) return false;
      if (!r.modalities || r.modalities.length === 0) return true;
      return r.modalities.includes(modality);
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const seenKeys = new Set<string>();
  const slots: AvailableSlot[] = [];

  for (const rule of activeRules) {
    const startMin = hhmmToMinutes(rule.startTime);
    const endMin = hhmmToMinutes(rule.endTime);
    const duration =
      params.durationMinutesOverride && params.durationMinutesOverride >= 15
        ? params.durationMinutesOverride
        : rule.slotDurationMinutes;
    const buffer = rule.bufferMinutes ?? 0;
    const step = duration + buffer;

    if (duration <= 0 || step <= 0) continue;

    for (let cursor = startMin; cursor + duration <= endMin; cursor += step) {
      const slotStartStr = minutesToHhmm(cursor);
      const slotEndStr = minutesToHhmm(cursor + duration);
      if (seenKeys.has(slotStartStr)) continue;

      const startDate = recifeDateTimeToDate(dateStr, slotStartStr);
      const endDate = recifeDateTimeToDate(dateStr, slotEndStr);
      const sMs = startDate.getTime();
      const eMs = endDate.getTime();

      // Apenas horários futuros (folga de 5 min)
      if (sMs <= nowMs + 5 * 60 * 1000) continue;

      const blockedByPartial = partialBlocks.some(
        (b) => b.startMs < eMs && b.endMs > sMs
      );
      if (blockedByPartial) continue;

      const occupiedByLock = lockRanges.some(
        (l) => l.startMs < eMs && l.endMs > sMs
      );
      if (occupiedByLock) continue;

      seenKeys.add(slotStartStr);
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        startDate,
        endDate,
        durationMinutes: duration,
        trainerUid: rule.trainerUid ?? null,
      });
    }
  }

  return slots.sort((a, b) => a.startTime.localeCompare(b.startTime));
}
