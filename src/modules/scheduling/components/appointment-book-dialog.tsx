"use client";

import * as React from "react";
import { AlertCircle, CalendarDays, Clock, Loader2 } from "lucide-react";
import {
  addDaysToDateStr,
  computeAvailableSlotsForDate,
  formatShortDayLabelRecife,
  generateRecurringDatesRecife,
  getDayOfWeekRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import { appointmentRequestSchema } from "@/lib/validators/scheduling";
import {
  confirmAppointmentViaServer,
  requestAppointment,
} from "@/modules/scheduling/scheduling-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type {
  AppointmentModality,
  AvailabilityRuleRecord,
  BlockedDateRecord,
  SlotLockRecord,
} from "@/types/scheduling";
import type { ServiceRecord } from "@/types/tasks-services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface AppointmentBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "admin" | "tutor";
  orgId: string;
  actorUid: string;
  fixedTutorId?: string;
  defaultDogId?: string;
  tutors: TutorRecord[];
  dogs: DogRecord[];
  services: ServiceRecord[];
  rules: AvailabilityRuleRecord[];
  blockedDates: BlockedDateRecord[];
  slotLocks: SlotLockRecord[];
  onSaved: () => void;
}

function AppointmentBookBody({
  onOpenChange,
  mode,
  orgId,
  actorUid,
  fixedTutorId,
  defaultDogId,
  tutors,
  dogs,
  services,
  rules,
  blockedDates,
  slotLocks,
  onSaved,
}: Omit<AppointmentBookDialogProps, "open">) {
  const isAdmin = mode === "admin";
  const initialDog = defaultDogId
    ? dogs.find((d) => d.id === defaultDogId)
    : dogs.find((d) => d.status === "active") ?? dogs[0];

  const [tutorId, setTutorId] = React.useState(
    () => fixedTutorId ?? initialDog?.tutorId ?? tutors[0]?.id ?? ""
  );
  const [dogId, setDogId] = React.useState(
    () => defaultDogId ?? initialDog?.id ?? ""
  );
  const [serviceId, setServiceId] = React.useState<string>("none");
  const [modality, setModality] = React.useState<AppointmentModality>("in_person");

  const todayRecife = getRecifeTodayStr();
  const quickDays = React.useMemo(
    () => Array.from({ length: 10 }, (_, idx) => addDaysToDateStr(todayRecife, idx)),
    [todayRecife]
  );

  const [dateStr, setDateStr] = React.useState(() => quickDays[1] ?? todayRecife);
  const [selectedStartTime, setSelectedStartTime] = React.useState<string>("");
  const [locationNotes, setLocationNotes] = React.useState("");
  const [meetingUrl, setMeetingUrl] = React.useState("");
  const [tutorNotes, setTutorNotes] = React.useState("");
  const [staffNotes, setStaffNotes] = React.useState("");
  const [confirmImmediately, setConfirmImmediately] = React.useState(isAdmin);
  const [enableRecurrence, setEnableRecurrence] = React.useState(false);
  const [recurrenceDays, setRecurrenceDays] = React.useState<number[]>(() => [
    getDayOfWeekRecife(quickDays[1] ?? todayRecife),
  ]);
  const [recurrenceUntil, setRecurrenceUntil] = React.useState(() =>
    addDaysToDateStr(quickDays[1] ?? todayRecife, 28)
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const recurringPreviewDates = React.useMemo(() => {
    if (!isAdmin || !confirmImmediately || !enableRecurrence) return [];
    const baseDay = getDayOfWeekRecife(dateStr);
    const days = recurrenceDays.includes(baseDay)
      ? recurrenceDays
      : [...recurrenceDays, baseDay];
    return generateRecurringDatesRecife({
      startDateStr: dateStr,
      untilDateStr: recurrenceUntil,
      daysOfWeek: days,
      maxOccurrences: 60,
    });
  }, [isAdmin, confirmImmediately, enableRecurrence, dateStr, recurrenceDays, recurrenceUntil]);

  function toggleRecurrenceDay(dayIdx: number) {
    setRecurrenceDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  }

  const tutorDogs = React.useMemo(
    () => dogs.filter((d) => d.tutorId === tutorId && d.status !== "archived"),
    [dogs, tutorId]
  );

  const resolvedDogId =
    dogId && tutorDogs.some((d) => d.id === dogId)
      ? dogId
      : tutorDogs[0]?.id ?? "";

  const selectedService = services.find((s) => s.id === serviceId);

  const availableSlots = React.useMemo(
    () =>
      computeAvailableSlotsForDate({
        dateStr,
        modality,
        rules,
        blockedDates,
        slotLocks,
        durationMinutesOverride: selectedService?.durationMinutes,
      }),
    [dateStr, modality, rules, blockedDates, slotLocks, selectedService]
  );

  const activeSlot =
    availableSlots.find((s) => s.startTime === selectedStartTime) ??
    availableSlots[0] ??
    null;

  function handleTutorChange(nextTutorId: string) {
    setTutorId(nextTutorId);
    const match = dogs.find(
      (d) => d.tutorId === nextTutorId && d.status !== "archived"
    );
    setDogId(match?.id ?? "");
  }

  function handleServiceChange(nextServiceId: string) {
    setServiceId(nextServiceId);
    const svc = services.find((s) => s.id === nextServiceId);
    if (svc && (svc.modality === "in_person" || svc.modality === "online")) {
      setModality(svc.modality);
    }
    setSelectedStartTime("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!activeSlot) {
      setError("Escolha uma data e horário disponível.");
      return;
    }

    const parsed = appointmentRequestSchema.safeParse({
      tutorId,
      dogId: resolvedDogId,
      serviceId: serviceId !== "none" ? serviceId : "",
      modality,
      dateStr,
      startTime: activeSlot.startTime,
      endTime: activeSlot.endTime,
      locationNotes: modality === "in_person" ? locationNotes : "",
      meetingUrl: isAdmin && modality === "online" ? meetingUrl : "",
      tutorNotes,
      staffNotes: isAdmin ? staffNotes : "",
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados informados.");
      return;
    }

    setSaving(true);
    try {
      const appointmentId = await requestAppointment({
        orgId,
        actorUid,
        data: parsed.data,
      });

      if (isAdmin && confirmImmediately) {
        const baseDay = getDayOfWeekRecife(parsed.data.dateStr);
        const days = recurrenceDays.includes(baseDay)
          ? recurrenceDays
          : [...recurrenceDays, baseDay];
        await confirmAppointmentViaServer({
          appointmentId,
          meetingUrl: parsed.data.meetingUrl || null,
          locationNotes: parsed.data.locationNotes || null,
          staffNotes: parsed.data.staffNotes || null,
          recurrence:
            enableRecurrence && recurrenceUntil >= parsed.data.dateStr
              ? { daysOfWeek: days, untilDateStr: recurrenceUntil }
              : null,
        });
      }

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível concluir o agendamento."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedTutorName =
    tutors.find((t) => t.id === tutorId)?.name ?? "Selecione o tutor";
  const selectedDogName =
    tutorDogs.find((d) => d.id === resolvedDogId)?.name ?? "Selecione o cão";
  const selectedServiceName =
    serviceId === "none"
      ? "Atendimento avulso (duração padrão)"
      : selectedService?.name ?? "Serviço";

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2">
        {isAdmin && (
          <div className="space-y-1.5">
            <Label className="text-xs">Tutor *</Label>
            <Select
              value={tutorId}
              onValueChange={(next) => {
                if (next) handleTutorChange(next);
              }}
            >
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue>{selectedTutorName}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {tutors.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs">Cão *</Label>
          <Select
            value={resolvedDogId}
            onValueChange={(next) => {
              if (next) setDogId(next);
            }}
          >
            <SelectTrigger className="h-11 rounded-xl">
              <SelectValue>{selectedDogName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {tutorDogs.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className={cn("space-y-1.5", !isAdmin && "sm:col-span-1")}>
          <Label className="text-xs">Serviço (opcional)</Label>
          <Select
            value={serviceId}
            onValueChange={(next) => {
              if (next) handleServiceChange(next);
            }}
          >
            <SelectTrigger className="h-11 rounded-xl">
              <SelectValue>{selectedServiceName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Atendimento avulso</SelectItem>
              {services
                .filter((s) => s.isActive)
                .map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} min)
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Modalidade */}
      <div className="space-y-1.5">
        <Label className="text-xs">Modalidade *</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {(["in_person", "online"] as const).map((mod) => (
            <button
              key={mod}
              type="button"
              onClick={() => {
                setModality(mod);
                setSelectedStartTime("");
              }}
              className={cn(
                "h-11 rounded-xl border text-xs font-semibold transition-colors",
                modality === mod
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-foreground border-border hover:bg-muted"
              )}
            >
              {mod === "in_person" ? "Presencial" : "Online (Videochamada)"}
            </button>
          ))}
        </div>
      </div>

      {/* Seletor de data adaptado ao celular + input date */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="book-date" className="text-xs flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-primary" />
            <span>Escolha a data (America/Recife)</span>
          </Label>
          <Input
            id="book-date"
            type="date"
            min={todayRecife}
            value={dateStr}
            onChange={(e) => {
              setDateStr(e.target.value);
              setSelectedStartTime("");
            }}
            className="h-9 w-40 rounded-lg text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {quickDays.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => {
                setDateStr(day);
                setSelectedStartTime("");
              }}
              className={cn(
                "px-3 h-10 rounded-xl border text-xs whitespace-nowrap transition-colors shrink-0",
                dateStr === day
                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                  : "bg-card text-foreground border-border hover:bg-muted"
              )}
            >
              {formatShortDayLabelRecife(day)}
            </button>
          ))}
        </div>
      </div>

      {/* Horários livres calculados */}
      <div className="rounded-2xl border border-border bg-muted/25 p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Clock className="size-3.5 text-primary" />
          <span>Horários disponíveis ({availableSlots.length})</span>
        </p>

        {rules.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nenhuma janela de atendimento configurada ainda.
            {isAdmin && " Configure em “Horários & Bloqueios”."}
          </p>
        ) : availableSlots.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Sem horários livres nesta data ou modalidade. Escolha outro dia acima.
          </p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {availableSlots.map((slot) => {
              const isSel = activeSlot?.startTime === slot.startTime;
              return (
                <button
                  key={slot.startTime}
                  type="button"
                  onClick={() => setSelectedStartTime(slot.startTime)}
                  className={cn(
                    "h-11 rounded-xl border text-xs font-semibold tabular-nums transition-colors",
                    isSel
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-border hover:border-primary/50"
                  )}
                >
                  {slot.startTime}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {modality === "in_person" ? (
        <div className="space-y-1.5">
          <Label className="text-xs">Endereço ou referência do local</Label>
          <Input
            value={locationNotes}
            onChange={(e) => setLocationNotes(e.target.value)}
            placeholder="Ex.: Condomínio Jardins ou parque combinado"
            className="h-11 rounded-xl"
          />
        </div>
      ) : isAdmin ? (
        <div className="space-y-1.5">
          <Label className="text-xs">Link da videochamada (Google Meet / Zoom)</Label>
          <Input
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="h-11 rounded-xl"
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label className="text-xs">
          {isAdmin ? "Observações para o tutor" : "Observações ou objetivo desta sessão"}
        </Label>
        <Textarea
          value={isAdmin ? staffNotes : tutorNotes}
          onChange={(e) =>
            isAdmin ? setStaffNotes(e.target.value) : setTutorNotes(e.target.value)
          }
          placeholder="Conte o foco principal desejado para este atendimento..."
          rows={2}
          className="rounded-xl resize-none"
        />
      </div>

      {isAdmin && (
        <div className="space-y-3 rounded-2xl border border-border bg-muted/25 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-medium text-foreground">
                Confirmar e travar horário imediatamente
              </p>
              <p className="text-[11px] text-muted-foreground">
                Garante proteção automática contra dupla reserva na agenda.
              </p>
            </div>
            <Switch
              checked={confirmImmediately}
              onCheckedChange={setConfirmImmediately}
            />
          </div>

          {confirmImmediately && (
            <div className="pt-2.5 border-t border-border/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-foreground">
                    Repetir horário fixo para este cliente (semana/mês)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Já deixa todas as datas confirmadas e reservadas automaticamente.
                  </p>
                </div>
                <Switch
                  checked={enableRecurrence}
                  onCheckedChange={(checked) => {
                    setEnableRecurrence(checked);
                    if (checked) {
                      const d = getDayOfWeekRecife(dateStr);
                      setRecurrenceDays((prev) =>
                        prev.includes(d) ? prev : [...prev, d].sort((a, b) => a - b)
                      );
                      if (recurrenceUntil < dateStr) {
                        setRecurrenceUntil(addDaysToDateStr(dateStr, 28));
                      }
                    }
                  }}
                />
              </div>

              {enableRecurrence && (
                <div className="space-y-2.5 rounded-xl border border-border bg-background p-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Dias fixos do cliente</Label>
                    <div className="grid grid-cols-7 gap-1">
                      {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((short, idx) => {
                        const baseDay = getDayOfWeekRecife(dateStr);
                        const active = recurrenceDays.includes(idx) || idx === baseDay;
                        return (
                          <button
                            key={short}
                            type="button"
                            onClick={() => {
                              if (idx === baseDay) return;
                              toggleRecurrenceDay(idx);
                            }}
                            className={cn(
                              "h-8 rounded-lg border text-[11px] font-medium transition-colors",
                              active
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-muted-foreground border-border hover:border-primary/40"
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
                          onClick={() => setRecurrenceUntil(addDaysToDateStr(dateStr, p.days))}
                          className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:border-primary/40"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <Input
                      type="date"
                      min={dateStr}
                      value={recurrenceUntil}
                      onChange={(e) => setRecurrenceUntil(e.target.value)}
                      className="h-9 rounded-lg text-xs"
                    />
                  </div>

                  <p className="text-[11px] text-primary font-medium">
                    {recurringPreviewDates.length} sessão(ões) programada(s) neste horário. Datas já ocupadas ou bloqueadas serão puladas automaticamente.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={saving}
          className="h-10 rounded-xl"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={saving || !resolvedDogId || !activeSlot}
          className="h-10 rounded-xl"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>
            {saving
              ? "Processando..."
              : isAdmin
              ? confirmImmediately
                ? "Confirmar agendamento"
                : "Criar solicitação"
              : "Solicitar agendamento"}
          </span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AppointmentBookDialog({
  open,
  onOpenChange,
  mode,
  orgId,
  actorUid,
  fixedTutorId,
  defaultDogId,
  tutors,
  dogs,
  services,
  rules,
  blockedDates,
  slotLocks,
  onSaved,
}: AppointmentBookDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {mode === "admin" ? "Novo Atendimento" : "Solicitar Agendamento"}
          </DialogTitle>
          <DialogDescription>
            {mode === "admin"
              ? "Agende presencial ou online com proteção transacional contra conflito de horários."
              : "Selecione o cão, modalidade, data e horário livre (fuso America/Recife)."}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AppointmentBookBody
            key={`${fixedTutorId ?? ""}-${defaultDogId ?? ""}-${slotLocks.length}`}
            onOpenChange={onOpenChange}
            mode={mode}
            orgId={orgId}
            actorUid={actorUid}
            fixedTutorId={fixedTutorId}
            defaultDogId={defaultDogId}
            tutors={tutors}
            dogs={dogs}
            services={services}
            rules={rules}
            blockedDates={blockedDates}
            slotLocks={slotLocks}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
