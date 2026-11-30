"use client";

import * as React from "react";
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Laptop,
  Loader2,
  MapPin,
  Repeat,
  UserX,
  XCircle,
} from "lucide-react";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  addDaysToDateStr,
  computeAvailableSlotsForDate,
  generateRecurringDatesRecife,
  getDateStrRecife,
  getDayOfWeekRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import {
  cancelAppointmentByTutor,
  confirmAppointmentViaServer,
  requestTutorRescheduleViaServer,
  resolveRescheduleRequestViaServer,
  transitionAppointmentByStaff,
  updateConfirmedDetailsByStaff,
} from "@/modules/scheduling/scheduling-service";
import {
  APPOINTMENT_MODALITY_LABELS,
  APPOINTMENT_STATUS_LABELS,
  type AppointmentRecord,
  type AvailabilityRuleRecord,
  type BlockedDateRecord,
  type SlotLockRecord,
} from "@/types/scheduling";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface AppointmentActionDialogProps {
  appointment: AppointmentRecord | null;
  dogName?: string;
  tutorName?: string;
  serviceName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actorUid: string;
  isAdmin: boolean;
  rules: AvailabilityRuleRecord[];
  blockedDates: BlockedDateRecord[];
  slotLocks: SlotLockRecord[];
  onChanged: () => void;
}

function AppointmentActionBody({
  appointment,
  dogName,
  tutorName,
  serviceName,
  onOpenChange,
  actorUid,
  isAdmin,
  rules,
  blockedDates,
  slotLocks,
  onChanged,
}: Omit<AppointmentActionDialogProps, "open"> & {
  appointment: AppointmentRecord;
}) {
  const [meetingUrl, setMeetingUrl] = React.useState(
    () => appointment.meetingUrl ?? ""
  );
  const [locationNotes, setLocationNotes] = React.useState(
    () => appointment.locationNotes ?? ""
  );
  const [staffNotes, setStaffNotes] = React.useState(
    () => appointment.staffNotes ?? ""
  );
  const [cancelReason, setCancelReason] = React.useState("");

  const [showReschedule, setShowReschedule] = React.useState(false);
  const [rescheduleDate, setRescheduleDate] = React.useState(() =>
    getRecifeTodayStr()
  );
  const [rescheduleTime, setRescheduleTime] = React.useState("");
  const [tutorRescheduleReason, setTutorRescheduleReason] = React.useState("");

  const baseDateStr = React.useMemo(
    () => getDateStrRecife(appointment.startAt),
    [appointment.startAt]
  );
  const baseDayOfWeek = React.useMemo(
    () => getDayOfWeekRecife(baseDateStr),
    [baseDateStr]
  );
  const [enableRecurrence, setEnableRecurrence] = React.useState(false);
  const [recurrenceDays, setRecurrenceDays] = React.useState<number[]>(() => [
    getDayOfWeekRecife(getDateStrRecife(appointment.startAt)),
  ]);
  const [recurrenceUntil, setRecurrenceUntil] = React.useState(() =>
    addDaysToDateStr(getDateStrRecife(appointment.startAt), 28)
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [infoNotice, setInfoNotice] = React.useState<string | null>(null);

  const hasTutorRescheduleRequest =
    appointment.status === "reschedule_requested" &&
    appointment.rescheduleRequestedBy === "tutor" &&
    Boolean(appointment.requestedStartAt);

  const recurringPreviewDates = React.useMemo(() => {
    if (!isAdmin || !enableRecurrence) return [];
    const days = recurrenceDays.includes(baseDayOfWeek)
      ? recurrenceDays
      : [...recurrenceDays, baseDayOfWeek];
    return generateRecurringDatesRecife({
      startDateStr: baseDateStr,
      untilDateStr: recurrenceUntil,
      daysOfWeek: days,
      maxOccurrences: 60,
    });
  }, [isAdmin, enableRecurrence, recurrenceDays, baseDayOfWeek, baseDateStr, recurrenceUntil]);

  function toggleRecurrenceDay(dayIdx: number) {
    if (dayIdx === baseDayOfWeek) return;
    setRecurrenceDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  }

  const rescheduleSlots = React.useMemo(
    () =>
      showReschedule
        ? computeAvailableSlotsForDate({
          dateStr: rescheduleDate,
          modality: appointment.modality,
          rules,
          blockedDates,
          slotLocks,
        })
        : [],
    [showReschedule, rescheduleDate, appointment.modality, rules, blockedDates, slotLocks]
  );

  const activeRescheduleSlot =
    rescheduleSlots.find((s) => s.startTime === rescheduleTime) ??
    rescheduleSlots[0] ??
    null;

  async function handleConfirm() {
    setSaving(true);
    setError(null);
    setInfoNotice(null);
    try {
      const days = recurrenceDays.includes(baseDayOfWeek)
        ? recurrenceDays
        : [...recurrenceDays, baseDayOfWeek];
      const res = await confirmAppointmentViaServer({
        appointmentId: appointment.id,
        meetingUrl: meetingUrl.trim() || null,
        locationNotes: locationNotes.trim() || null,
        staffNotes: staffNotes.trim() || null,
        recurrence:
          enableRecurrence && recurrenceUntil >= baseDateStr
            ? { daysOfWeek: days, untilDateStr: recurrenceUntil }
            : null,
      });
      onChanged();
      if (res.skippedDates.length > 0) {
        setInfoNotice(
          `${res.createdCount} horário(s) confirmado(s). Pulados por conflito/bloqueio: ${res.skippedDates.join(", ")}.`
        );
      } else {
        onOpenChange(false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível confirmar o agendamento."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTutorRequestReschedule() {
    if (!activeRescheduleSlot) {
      setError("Escolha uma nova data e horário livre para solicitar a troca.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await requestTutorRescheduleViaServer({
        appointmentId: appointment.id,
        requestedStartIso: activeRescheduleSlot.startDate.toISOString(),
        requestedEndIso: activeRescheduleSlot.endDate.toISOString(),
        reason: tutorRescheduleReason.trim() || null,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar o pedido de troca de horário."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleResolveTutorReschedule(decision: "approve" | "reject") {
    setSaving(true);
    setError(null);
    try {
      await resolveRescheduleRequestViaServer({
        appointmentId: appointment.id,
        decision,
        staffNotes: staffNotes.trim() || null,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível responder ao pedido de troca."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConfirmedDetails() {
    setSaving(true);
    setError(null);
    try {
      await updateConfirmedDetailsByStaff({
        appointmentId: appointment.id,
        meetingUrl: meetingUrl.trim() || null,
        locationNotes: locationNotes.trim() || null,
        staffNotes: staffNotes.trim() || null,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar detalhes.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReschedule() {
    if (!activeRescheduleSlot) {
      setError("Escolha um horário livre para propor o reagendamento.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await transitionAppointmentByStaff({
        appointmentId: appointment.id,
        actorUid,
        nextStatus: "reschedule_requested",
        staffNotes: staffNotes.trim() || null,
        newStartAt: activeRescheduleSlot.startDate,
        newEndAt: activeRescheduleSlot.endDate,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao propor reagendamento.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStaffStatus(
    nextStatus: "completed" | "no_show" | "rejected" | "cancelled"
  ) {
    setSaving(true);
    setError(null);
    try {
      await transitionAppointmentByStaff({
        appointmentId: appointment.id,
        actorUid,
        nextStatus,
        staffNotes: staffNotes.trim() || null,
        cancelReason: cancelReason.trim() || null,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar agendamento."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTutorCancel() {
    setSaving(true);
    setError(null);
    try {
      await cancelAppointmentByTutor({
        appointmentId: appointment.id,
        cancelReason: cancelReason.trim() || null,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao cancelar agendamento."
      );
    } finally {
      setSaving(false);
    }
  }

  const canConfirm =
    isAdmin &&
    (appointment.status === "pending" ||
      appointment.status === "reschedule_requested");
  const canTutorCancel =
    !isAdmin &&
    (appointment.status === "pending" ||
      appointment.status === "confirmed" ||
      appointment.status === "reschedule_requested");

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {infoNotice && (
        <Alert className="rounded-xl border-primary/30 bg-sage-soft/50">
          <CheckCircle2 className="size-4 text-primary" />
          <AlertDescription className="text-xs text-foreground">
            {infoNotice}
          </AlertDescription>
        </Alert>
      )}

      {hasTutorRescheduleRequest && appointment.requestedStartAt && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <BellRing className="size-4 shrink-0 text-amber-600" />
            <span>
              {isAdmin
                ? "O cliente solicitou troca de horário para este dia"
                : "Seu pedido de troca de horário está aguardando aprovação"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-xl bg-background/80 border border-border px-3 py-2">
              <p className="text-[10px] uppercase text-muted-foreground">Horário atual</p>
              <p className="font-semibold text-foreground mt-0.5">
                {formatDateTimeRecife(appointment.startAt)}
              </p>
            </div>
            <div className="rounded-xl bg-background border border-amber-500/40 px-3 py-2">
              <p className="text-[10px] uppercase text-amber-700 font-semibold">
                Novo horário solicitado
              </p>
              <p className="font-semibold text-foreground mt-0.5">
                {formatDateTimeRecife(appointment.requestedStartAt)}
              </p>
            </div>
          </div>
          {appointment.rescheduleReason && (
            <p className="text-foreground/90">
              <strong>Motivo:</strong> {appointment.rescheduleReason}
            </p>
          )}
          {isAdmin && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                disabled={saving}
                onClick={() => void handleResolveTutorReschedule("approve")}
                className="h-9 rounded-xl flex-1 sm:flex-none"
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
                <span>Aprovar troca</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => void handleResolveTutorReschedule("reject")}
                className="h-9 rounded-xl flex-1 sm:flex-none bg-background"
              >
                <XCircle className="size-3.5" />
                <span>Manter horário original</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-muted/25 p-4 space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              appointment.status === "confirmed" ||
                appointment.status === "completed"
                ? "default"
                : appointment.status === "cancelled" ||
                  appointment.status === "rejected"
                  ? "destructive"
                  : "secondary"
            }
            className="rounded-full text-[11px]"
          >
            {APPOINTMENT_STATUS_LABELS[appointment.status]}
          </Badge>
          <Badge variant="outline" className="rounded-full text-[11px] gap-1">
            {appointment.modality === "online" ? (
              <Laptop className="size-3" />
            ) : (
              <MapPin className="size-3" />
            )}
            <span>{APPOINTMENT_MODALITY_LABELS[appointment.modality]}</span>
          </Badge>
          {serviceName && (
            <Badge variant="outline" className="rounded-full text-[10px]">
              {serviceName}
            </Badge>
          )}
        </div>

        <p className="font-heading text-base font-semibold text-foreground pt-1">
          {formatDateTimeRecife(appointment.startAt)} (America/Recife)
        </p>

        <p className="text-foreground">
          {dogName ? `Cão: ${dogName}` : ""}
          {tutorName && isAdmin ? ` · Tutor: ${tutorName}` : ""}
        </p>

        {appointment.tutorNotes && (
          <p className="text-muted-foreground pt-1">
            <strong>Tutor:</strong> {appointment.tutorNotes}
          </p>
        )}

        {appointment.meetingUrl && (
          <a
            href={appointment.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline pt-1"
          >
            <ExternalLink className="size-3.5" />
            <span>Acessar link da videochamada</span>
          </a>
        )}

        {appointment.locationNotes && (
          <p className="text-muted-foreground">
            <strong>Local:</strong> {appointment.locationNotes}
          </p>
        )}

        {appointment.staffNotes && !isAdmin && (
          <div className="rounded-xl bg-sage-soft/50 border border-primary/20 p-3 mt-1">
            <p className="font-semibold text-primary">Orientações do adestrador</p>
            <p className="text-foreground mt-0.5">{appointment.staffNotes}</p>
          </div>
        )}
      </div>

      {/* Painel do Adestrador */}
      {isAdmin &&
        (appointment.status === "pending" ||
          appointment.status === "confirmed" ||
          appointment.status === "reschedule_requested") && (
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            {appointment.modality === "online" ? (
              <div className="space-y-1">
                <Label className="text-xs">Link da videochamada</Label>
                <Input
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="h-10 rounded-xl"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label className="text-xs">Local presencial</Label>
                <Input
                  value={locationNotes}
                  onChange={(e) => setLocationNotes(e.target.value)}
                  placeholder="Endereço ou observação de chegada"
                  className="h-10 rounded-xl"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Orientações para o atendimento</Label>
              <Textarea
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                rows={2}
                className="rounded-xl"
              />
            </div>

            {showReschedule && (
              <div className="rounded-xl border border-primary/25 bg-muted/25 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold">Novo dia e horário</Label>
                  <Input
                    type="date"
                    min={getRecifeTodayStr()}
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setRescheduleTime("");
                    }}
                    className="h-9 w-36 rounded-lg text-xs bg-background"
                  />
                </div>
                {rescheduleSlots.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Sem horários livres nesta data.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {rescheduleSlots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => setRescheduleTime(slot.startTime)}
                        className={cn(
                          "h-9 rounded-lg border text-xs font-medium",
                          activeRescheduleSlot?.startTime === slot.startTime
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border"
                        )}
                      >
                        {slot.startTime}
                      </button>
                    ))}
                  </div>
                )}
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !activeRescheduleSlot}
                  onClick={() => void handleReschedule()}
                  className="h-9 rounded-xl w-full"
                >
                  Salvar proposta de reagendamento
                </Button>
              </div>
            )}

            {canConfirm && !hasTutorRescheduleRequest && (
              <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Repeat className="size-3.5 text-primary shrink-0" />
                    <div>
                      <p className="font-medium text-foreground">
                        Confirmar como horário fixo (semana/mês)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Reserva automaticamente o horário do cliente pelo período escolhido.
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={enableRecurrence}
                    onCheckedChange={setEnableRecurrence}
                  />
                </div>

                {enableRecurrence && (
                  <div className="space-y-2.5 pt-2 border-t border-border/70">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Dias fixos do cliente</Label>
                      <div className="grid grid-cols-7 gap-1">
                        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((short, idx) => {
                          const active =
                            recurrenceDays.includes(idx) || idx === baseDayOfWeek;
                          return (
                            <button
                              key={short}
                              type="button"
                              onClick={() => toggleRecurrenceDay(idx)}
                              className={cn(
                                "h-8 rounded-lg border text-[11px] font-medium transition-colors",
                                active
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-background text-muted-foreground border-border"
                              )}
                            >
                              {short}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px]">Repetir até</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: "1 semana", days: 7 },
                          { label: "2 semanas", days: 14 },
                          { label: "1 mês", days: 28 },
                          { label: "2 meses", days: 56 },
                          { label: "3 meses", days: 84 },
                        ].map((p) => (
                          <button
                            key={p.days}
                            type="button"
                            onClick={() =>
                              setRecurrenceUntil(addDaysToDateStr(baseDateStr, p.days))
                            }
                            className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:border-primary/40"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <Input
                        type="date"
                        min={baseDateStr}
                        value={recurrenceUntil}
                        onChange={(e) => setRecurrenceUntil(e.target.value)}
                        className="h-9 rounded-lg bg-background text-xs"
                      />
                    </div>

                    <p className="text-[11px] text-primary font-medium">
                      {recurringPreviewDates.length} aula(s) será(ão) confirmada(s). Datas ocupadas ou bloqueadas serão puladas com aviso.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {canConfirm && !hasTutorRescheduleRequest && (
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirm()}
                  className="h-10 rounded-xl flex-1 sm:flex-none"
                >
                  {saving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  <span>
                    {enableRecurrence && recurringPreviewDates.length > 1
                      ? `Confirmar série (${recurringPreviewDates.length})`
                      : "Confirmar horário"}
                  </span>
                </Button>
              )}

              {appointment.status === "confirmed" && (
                <>
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveConfirmedDetails()}
                    variant="outline"
                    className="h-10 rounded-xl"
                  >
                    Salvar detalhes
                  </Button>
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleStaffStatus("completed")}
                    className="h-10 rounded-xl"
                  >
                    <CheckCircle2 className="size-4" />
                    <span>Concluir</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void handleStaffStatus("no_show")}
                    className="h-10 rounded-xl"
                  >
                    <UserX className="size-4" />
                    <span>Falta</span>
                  </Button>
                </>
              )}

              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setShowReschedule((v) => !v)}
                className="h-10 rounded-xl"
              >
                <CalendarClock className="size-4" />
                <span>Reagendar</span>
              </Button>
            </div>

            <div className="pt-2 border-t border-border/70 flex flex-col sm:flex-row gap-2">
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Motivo de recusa ou cancelamento (opcional)"
                className="h-9 rounded-xl text-xs flex-1"
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() =>
                  void handleStaffStatus(
                    appointment.status === "pending" ? "rejected" : "cancelled"
                  )
                }
                className="h-9 rounded-xl text-destructive hover:text-destructive shrink-0"
              >
                <XCircle className="size-4" />
                <span>
                  {appointment.status === "pending" ? "Recusar" : "Cancelar"}
                </span>
              </Button>
            </div>
          </div>
        )}

      {/* Ações do Tutor: Solicitar troca de horário ou Cancelar */}
      {canTutorCancel && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-primary/25 bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Precisa alterar o horário deste dia?
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Escolha outro horário livre para enviar um alerta ao adestrador.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={showReschedule ? "secondary" : "outline"}
                disabled={saving}
                onClick={() => setShowReschedule((v) => !v)}
                className="h-9 rounded-xl"
              >
                <CalendarClock className="size-3.5" />
                <span>{showReschedule ? "Fechar" : "Solicitar troca de horário"}</span>
              </Button>
            </div>

            {showReschedule && (
              <div className="rounded-xl border border-border bg-muted/25 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-medium">Nova data desejada</Label>
                  <Input
                    type="date"
                    min={getRecifeTodayStr()}
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setRescheduleTime("");
                    }}
                    className="h-9 w-36 rounded-lg text-xs bg-background"
                  />
                </div>

                {rescheduleSlots.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Sem horários livres nesta data. Tente outro dia.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {rescheduleSlots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => setRescheduleTime(slot.startTime)}
                        className={cn(
                          "h-9 rounded-lg border text-xs font-medium",
                          activeRescheduleSlot?.startTime === slot.startTime
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border"
                        )}
                      >
                        {slot.startTime}
                      </button>
                    ))}
                  </div>
                )}

                <Input
                  value={tutorRescheduleReason}
                  onChange={(e) => setTutorRescheduleReason(e.target.value)}
                  placeholder="Motivo da troca (opcional, ex.: imprevisto no trabalho)"
                  className="h-9 rounded-xl text-xs bg-background"
                />

                <Button
                  type="button"
                  size="sm"
                  disabled={saving || !activeRescheduleSlot}
                  onClick={() => void handleTutorRequestReschedule()}
                  className="h-9 rounded-xl w-full"
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <BellRing className="size-3.5" />
                  )}
                  <span>Enviar pedido de troca ao adestrador</span>
                </Button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <Label className="text-xs font-medium">
              Precisa cancelar este agendamento?
            </Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Informe o motivo (opcional)..."
                className="h-10 rounded-xl text-xs flex-1"
              />
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => void handleTutorCancel()}
                className="h-10 rounded-xl text-destructive hover:text-destructive shrink-0"
              >
                <XCircle className="size-4" />
                <span>Cancelar agendamento</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppointmentActionDialog({
  appointment,
  dogName,
  tutorName,
  serviceName,
  open,
  onOpenChange,
  actorUid,
  isAdmin,
  rules,
  blockedDates,
  slotLocks,
  onChanged,
}: AppointmentActionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Detalhes do Atendimento
          </DialogTitle>
          <DialogDescription>
            Fuso horário oficial America/Recife com validação de disponibilidade.
          </DialogDescription>
        </DialogHeader>
        {open && appointment && (
          <AppointmentActionBody
            key={appointment.id}
            appointment={appointment}
            dogName={dogName}
            tutorName={tutorName}
            serviceName={serviceName}
            onOpenChange={onOpenChange}
            actorUid={actorUid}
            isAdmin={isAdmin}
            rules={rules}
            blockedDates={blockedDates}
            slotLocks={slotLocks}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
