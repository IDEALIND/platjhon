"use client";

import * as React from "react";
import {
  AlertCircle,
  CalendarDays,
  CalendarX,
  CheckCircle2,
  Clock,
  Dog,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDateRecife, formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  addDaysToDateStr,
  generateRecurringDatesRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import {
  availabilityRuleSchema,
  blockedDateSchema,
} from "@/lib/validators/scheduling";
import {
  createBlockedDate,
  createClientScheduleViaServer,
  deleteAvailabilityRule,
  deleteBlockedDate,
  saveAvailabilityRulesBatch,
  seedDefaultAvailabilityRules,
} from "@/modules/scheduling/scheduling-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import {
  WEEKDAY_LABELS,
  type AppointmentModality,
  type AvailabilityRuleRecord,
  type BlockedDateRecord,
} from "@/types/scheduling";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "cn";

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

function formatBrDate(yyyyMmDd?: string | null): string {
  if (!yyyyMmDd || !/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) return "";
  const [y, m, d] = yyyyMmDd.split("-");
  return `${d}/${m}/${y}`;
}

interface AvailabilityManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  tutors?: TutorRecord[];
  dogs?: DogRecord[];
  rules: AvailabilityRuleRecord[];
  blockedDates: BlockedDateRecord[];
  onChanged: () => void;
}

function AvailabilityManagerBody({
  onOpenChange,
  orgId,
  actorUid,
  tutors = [],
  dogs = [],
  rules,
  blockedDates,
  onChanged,
}: Omit<AvailabilityManagerDialogProps, "open">) {
  const todayStr = React.useMemo(() => getRecifeTodayStr(), []);

  // Estado da Escala de Cães & Tutores
  const firstActiveDog = React.useMemo(
    () => dogs.find((d) => d.status === "active") ?? dogs[0] ?? null,
    [dogs]
  );
  const [schedTutorId, setSchedTutorId] = React.useState(
    () => firstActiveDog?.tutorId ?? tutors[0]?.id ?? ""
  );
  const [schedDogId, setSchedDogId] = React.useState(() => firstActiveDog?.id ?? "");
  const [schedDays, setSchedDays] = React.useState<number[]>([1, 3, 5]);
  const [schedStartTime, setSchedStartTime] = React.useState("09:00");
  const [schedDuration, setSchedDuration] = React.useState("60");
  const [schedModality, setSchedModality] = React.useState<AppointmentModality>("in_person");
  const [schedFrom, setSchedFrom] = React.useState(() => getRecifeTodayStr());
  const [schedUntil, setSchedUntil] = React.useState(() =>
    addDaysToDateStr(getRecifeTodayStr(), 30)
  );
  const [schedLocation, setSchedLocation] = React.useState("");
  const [schedNotice, setSchedNotice] = React.useState<string | null>(null);

  const schedTutorDogs = React.useMemo(
    () => dogs.filter((d) => d.tutorId === schedTutorId && d.status !== "archived"),
    [dogs, schedTutorId]
  );
  const resolvedSchedDogId =
    schedDogId && schedTutorDogs.some((d) => d.id === schedDogId)
      ? schedDogId
      : schedTutorDogs[0]?.id ?? "";

  const schedPreviewDates = React.useMemo(
    () =>
      generateRecurringDatesRecife({
        startDateStr: schedFrom,
        untilDateStr: schedUntil,
        daysOfWeek: schedDays,
        maxOccurrences: 60,
      }),
    [schedFrom, schedUntil, schedDays]
  );

  function toggleSchedDay(dayIdx: number) {
    setSchedDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  }

  async function handleSaveClientSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSchedNotice(null);

    if (!schedTutorId || !resolvedSchedDogId) {
      setError("Selecione o tutor e o cão para montar a escala.");
      return;
    }
    if (schedDays.length === 0) {
      setError("Selecione ao menos um dia da semana.");
      return;
    }

    setSaving(true);
    try {
      const res = await createClientScheduleViaServer({
        tutorId: schedTutorId,
        dogId: resolvedSchedDogId,
        modality: schedModality,
        startTime: schedStartTime,
        durationMinutes: Number(schedDuration) || 60,
        daysOfWeek: schedDays,
        startDateStr: schedFrom,
        untilDateStr: schedUntil,
        locationNotes: schedLocation.trim() || null,
      });
      onChanged();
      setSchedNotice(
        res.skippedDates.length > 0
          ? `${res.createdCount} atendimento(s) confirmado(s) na escala! Pulados por conflito/bloqueio: ${res.skippedDates.map(formatBrDate).join(", ")}.`
          : `${res.createdCount} atendimento(s) confirmado(s) na escala do cão!`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar a escala do cão."
      );
    } finally {
      setSaving(false);
    }
  }
  const [selectedDays, setSelectedDays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = React.useState("08:00");
  const [endTime, setEndTime] = React.useState("18:00");
  const [slotDurationMinutes, setSlotDurationMinutes] = React.useState("60");
  const [bufferMinutes, setBufferMinutes] = React.useState("15");
  const [allowInPerson, setAllowInPerson] = React.useState(true);
  const [allowOnline, setAllowOnline] = React.useState(true);
  const [usePeriodLimit, setUsePeriodLimit] = React.useState(false);
  const [validFrom, setValidFrom] = React.useState(() => getRecifeTodayStr());
  const [validUntil, setValidUntil] = React.useState(() =>
    addDaysToDateStr(getRecifeTodayStr(), 30)
  );

  const [blockDate, setBlockDate] = React.useState(() => getRecifeTodayStr());
  const [allDay, setAllDay] = React.useState(true);
  const [blockStart, setBlockStart] = React.useState("12:00");
  const [blockEnd, setBlockEnd] = React.useState("14:00");
  const [blockReason, setBlockReason] = React.useState("");

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function toggleDay(dayIdx: number) {
    setSelectedDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  }

  function applyPeriodPreset(days: number) {
    setUsePeriodLimit(true);
    setValidFrom(todayStr);
    setValidUntil(addDaysToDateStr(todayStr, days));
  }

  async function handleSeedDefaults() {
    setSaving(true);
    setError(null);
    try {
      await seedDefaultAvailabilityRules({ orgId, actorUid });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar horários.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (selectedDays.length === 0) {
      setError("Selecione ao menos um dia da semana.");
      return;
    }

    const modalities: AppointmentModality[] = [];
    if (allowInPerson) modalities.push("in_person");
    if (allowOnline) modalities.push("online");

    const parsed = availabilityRuleSchema.safeParse({
      dayOfWeek: selectedDays[0],
      startTime,
      endTime,
      slotDurationMinutes: Number(slotDurationMinutes) || 60,
      bufferMinutes: Number(bufferMinutes) || 0,
      modalities,
      validFrom: usePeriodLimit ? validFrom : null,
      validUntil: usePeriodLimit ? validUntil : null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados da regra.");
      return;
    }

    setSaving(true);
    try {
      await saveAvailabilityRulesBatch({
        orgId,
        actorUid,
        daysOfWeek: selectedDays,
        data: {
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          slotDurationMinutes: parsed.data.slotDurationMinutes,
          bufferMinutes: parsed.data.bufferMinutes,
          modalities: parsed.data.modalities,
          validFrom: parsed.data.validFrom ?? null,
          validUntil: parsed.data.validUntil ?? null,
        },
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar horário.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = blockedDateSchema.safeParse({
      date: blockDate,
      allDay,
      startTime: blockStart,
      endTime: blockEnd,
      reason: blockReason,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados do bloqueio.");
      return;
    }

    setSaving(true);
    try {
      await createBlockedDate({ orgId, actorUid, data: parsed.data });
      setBlockReason("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao registrar bloqueio.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRule(id: string) {
    setSaving(true);
    try {
      await deleteAvailabilityRule(id);
      onChanged();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBlock(id: string) {
    setSaving(true);
    try {
      await deleteBlockedDate(id);
      onChanged();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="client-schedule" className="space-y-4">
        <TabsList className="grid grid-cols-3 h-10 w-full">
          <TabsTrigger value="client-schedule" className="text-xs">
            Escala (Cães)
          </TabsTrigger>
          <TabsTrigger value="rules" className="text-xs">
            Janelas ({rules.length})
          </TabsTrigger>
          <TabsTrigger value="blocks" className="text-xs">
            Bloqueios ({blockedDates.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="client-schedule" className="space-y-4">
          {schedNotice && (
            <Alert className="rounded-xl border-primary/30 bg-sage-soft/50">
              <CheckCircle2 className="size-4 text-primary" />
              <AlertDescription className="text-xs text-foreground">
                {schedNotice}
              </AlertDescription>
            </Alert>
          )}

          {tutors.length === 0 || dogs.length === 0 ? (
            <div className="rounded-2xl border border-border bg-muted/25 p-5 text-center space-y-1.5">
              <Dog className="size-6 text-muted-foreground mx-auto" />
              <p className="text-xs font-medium text-foreground">
                Cadastre um tutor e um cão primeiro
              </p>
              <p className="text-[11px] text-muted-foreground">
                Assim você poderá definir exatamente quais cães e tutores atende em cada dia da semana.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveClientSchedule(e)}
              className="rounded-2xl border border-border bg-muted/25 p-4 space-y-3.5"
            >
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Definir dias e horário fixo de um cão
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Escolha o tutor, o cão, os dias da semana, o horário e o período. Tudo já entra confirmado na sua agenda.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Tutor *</Label>
                  <Select
                    value={schedTutorId}
                    onValueChange={(next) => {
                      if (!next) return;
                      setSchedTutorId(next);
                      const first = dogs.find(
                        (d) => d.tutorId === next && d.status !== "archived"
                      );
                      setSchedDogId(first?.id ?? "");
                    }}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-background text-xs">
                      <SelectValue>
                        {tutors.find((t) => t.id === schedTutorId)?.name ??
                          "Selecione o tutor"}
                      </SelectValue>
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

                <div className="space-y-1">
                  <Label className="text-[11px]">Cão *</Label>
                  <Select
                    value={resolvedSchedDogId}
                    onValueChange={(next) => {
                      if (next) setSchedDogId(next);
                    }}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-background text-xs">
                      <SelectValue>
                        {schedTutorDogs.find((d) => d.id === resolvedSchedDogId)?.name ??
                          "Sem cão cadastrado"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {schedTutorDogs.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px]">
                  Dias em que atendo este cão ({schedDays.length} selecionado(s))
                </Label>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_SHORT.map((short, idx) => {
                    const active = schedDays.includes(idx);
                    return (
                      <button
                        key={short}
                        type="button"
                        onClick={() => toggleSchedDay(idx)}
                        className={cn(
                          "h-9 rounded-lg border text-[11px] font-medium transition-colors",
                          active
                            ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                            : "bg-background text-muted-foreground border-border hover:border-primary/40"
                        )}
                      >
                        {short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Horário</Label>
                  <Input
                    type="time"
                    value={schedStartTime}
                    onChange={(e) => setSchedStartTime(e.target.value)}
                    className="h-10 rounded-xl bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Duração (min)</Label>
                  <Input
                    inputMode="numeric"
                    value={schedDuration}
                    onChange={(e) => setSchedDuration(e.target.value)}
                    className="h-10 rounded-xl bg-background"
                  />
                </div>
                <div className="space-y-1 col-span-2 sm:col-span-1">
                  <Label className="text-[11px]">Modalidade</Label>
                  <Select
                    value={schedModality}
                    onValueChange={(next) => {
                      if (next === "in_person" || next === "online") {
                        setSchedModality(next);
                      }
                    }}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-background text-xs">
                      <SelectValue>
                        {schedModality === "online" ? "Online" : "Presencial"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in_person">Presencial</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-xl border border-border/80 bg-background/80 p-3 space-y-2.5">
                <Label className="text-[11px] font-semibold">Período desta escala</Label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "1 semana", days: 7 },
                    { label: "15 dias", days: 15 },
                    { label: "1 mês", days: 30 },
                    { label: "2 meses", days: 60 },
                    { label: "3 meses", days: 90 },
                  ].map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => {
                        setSchedFrom(todayStr);
                        setSchedUntil(addDaysToDateStr(todayStr, p.days));
                      }}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/40"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-[11px]">De</Label>
                    <Input
                      type="date"
                      value={schedFrom}
                      onChange={(e) => setSchedFrom(e.target.value)}
                      className="h-9 rounded-lg bg-background text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Até</Label>
                    <Input
                      type="date"
                      min={schedFrom}
                      value={schedUntil}
                      onChange={(e) => setSchedUntil(e.target.value)}
                      className="h-9 rounded-lg bg-background text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Local ou observação (opcional)</Label>
                <Input
                  value={schedLocation}
                  onChange={(e) => setSchedLocation(e.target.value)}
                  placeholder="Ex.: Residência do tutor / Parque"
                  className="h-10 rounded-xl bg-background text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] font-medium text-primary">
                  {schedPreviewDates.length} atendimento(s) programado(s)
                </p>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || !resolvedSchedDogId || schedPreviewDates.length === 0}
                  className="h-9 rounded-xl"
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Plus className="size-3.5" />
                  )}
                  <span>Salvar escala do cão</span>
                </Button>
              </div>
            </form>
          )}
        </TabsContent>

        <TabsContent value="rules" className="space-y-4">
          {rules.length === 0 && (
            <div className="rounded-2xl border border-primary/25 bg-sage-soft/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-foreground">
                Ative rapidamente o horário comercial padrão (Seg–Sex, 08:00–12:00 e 14:00–18:00, fuso America/Recife).
              </p>
              <Button
                type="button"
                size="sm"
                disabled={saving}
                onClick={() => void handleSeedDefaults()}
                className="h-9 rounded-xl shrink-0"
              >
                <Sparkles className="size-3.5" />
                <span>Gerar Seg–Sex padrão</span>
              </Button>
            </div>
          )}

          <form
            onSubmit={(e) => void handleAddRule(e)}
            className="rounded-2xl border border-border bg-muted/25 p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                Configurar dias e horários disponíveis
              </p>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedDays([1, 2, 3, 4, 5])}
                  className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Seg–Sex
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDays([1, 2, 3, 4, 5, 6])}
                  className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Seg–Sáb
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDays([0, 1, 2, 3, 4, 5, 6])}
                  className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Todos
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px]">Dias da semana ({selectedDays.length} selecionado(s))</Label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_SHORT.map((short, idx) => {
                  const active = selectedDays.includes(idx);
                  return (
                    <button
                      key={short}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={cn(
                        "h-9 rounded-lg border text-[11px] font-medium transition-colors",
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                          : "bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                      )}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-[11px]">Início</Label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-10 rounded-xl bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Término</Label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="h-10 rounded-xl bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Sessão (min)</Label>
                <Input
                  inputMode="numeric"
                  value={slotDurationMinutes}
                  onChange={(e) => setSlotDurationMinutes(e.target.value)}
                  className="h-10 rounded-xl bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Intervalo (min)</Label>
                <Input
                  inputMode="numeric"
                  value={bufferMinutes}
                  onChange={(e) => setBufferMinutes(e.target.value)}
                  className="h-10 rounded-xl bg-background"
                />
              </div>
            </div>

            {/* Prazo de vigência (tempo determinado ou contínuo) */}
            <div className="rounded-xl border border-border/80 bg-background/80 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-foreground">
                  <Switch checked={usePeriodLimit} onCheckedChange={setUsePeriodLimit} />
                  <span>Definir período determinado de vigência</span>
                </label>
                {!usePeriodLimit && (
                  <span className="text-[11px] text-muted-foreground">
                    Ativo continuamente
                  </span>
                )}
              </div>

              {usePeriodLimit && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "7 dias", days: 7 },
                      { label: "15 dias", days: 15 },
                      { label: "30 dias (mês)", days: 30 },
                      { label: "60 dias", days: 60 },
                      { label: "90 dias", days: 90 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => applyPeriodPreset(preset.days)}
                        className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 hover:bg-sage-soft/50 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Válido a partir de</Label>
                      <Input
                        type="date"
                        value={validFrom}
                        onChange={(e) => setValidFrom(e.target.value)}
                        className="h-9 rounded-lg bg-background text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Válido até</Label>
                      <Input
                        type="date"
                        value={validUntil}
                        min={validFrom}
                        onChange={(e) => setValidUntil(e.target.value)}
                        className="h-9 rounded-lg bg-background text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <Switch checked={allowInPerson} onCheckedChange={setAllowInPerson} />
                <span>Presencial</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <Switch checked={allowOnline} onCheckedChange={setAllowOnline} />
                <span>Online</span>
              </label>
              <Button
                type="submit"
                size="sm"
                disabled={saving || selectedDays.length === 0}
                className="h-9 rounded-xl ml-auto"
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span>
                  Salvar {selectedDays.length > 1 ? `(${selectedDays.length} dias)` : "horário"}
                </span>
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-semibold text-foreground">
                      {WEEKDAY_LABELS[r.dayOfWeek]} · {r.startTime}–{r.endTime}
                    </p>
                    {r.validFrom || r.validUntil ? (
                      <Badge variant="secondary" className="rounded-full text-[10px] gap-1">
                        <CalendarDays className="size-2.5" />
                        <span>
                          {r.validFrom ? formatBrDate(r.validFrom) : "Início"} até{" "}
                          {r.validUntil ? formatBrDate(r.validUntil) : "Indefinido"}
                        </span>
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        Contínuo
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {r.slotDurationMinutes} min · intervalo {r.bufferMinutes ?? 0} min ·{" "}
                    {(r.modalities ?? ["in_person", "online"])
                      .map((m) => (m === "in_person" ? "Presencial" : "Online"))
                      .join(" e ")}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={saving}
                  onClick={() => void handleDeleteRule(r.id)}
                  className="size-8 rounded-lg text-destructive shrink-0"
                  aria-label="Remover janela"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="blocks" className="space-y-4">
          <form
            onSubmit={(e) => void handleAddBlock(e)}
            className="rounded-2xl border border-border bg-muted/25 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-foreground">
              Bloquear data ou faixa de horário
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Data *</Label>
                <Input
                  type="date"
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="h-10 rounded-xl bg-background"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3 h-10 mt-auto text-xs">
                <span>Dia inteiro</span>
                <Switch checked={allDay} onCheckedChange={setAllDay} />
              </div>
            </div>

            {!allDay && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">De</Label>
                  <Input
                    type="time"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="h-10 rounded-xl bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Até</Label>
                  <Input
                    type="time"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="h-10 rounded-xl bg-background"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-[11px]">Motivo (opcional)</Label>
              <Input
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Ex.: Feriado, viagem técnica ou férias"
                className="h-10 rounded-xl bg-background"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="h-9 rounded-xl"
            >
              <CalendarX className="size-3.5" />
              <span>Registrar bloqueio</span>
            </Button>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {blockedDates.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      {b.allDay ? "Dia inteiro" : "Parcial"}
                    </Badge>
                    <span className="font-semibold text-foreground">
                      {b.date
                        ? formatDateRecife(`${b.date}T12:00:00-03:00`)
                        : formatDateTimeRecife(b.startAt)}
                    </span>
                  </div>
                  {b.reason && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {b.reason}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={saving}
                  onClick={() => void handleDeleteBlock(b.id)}
                  className="size-8 rounded-lg text-destructive"
                  aria-label="Remover bloqueio"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <DialogFooter className={cn("pt-1")}>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          className="h-10 rounded-xl"
        >
          <Clock className="size-3.5 mr-1 text-sage" />
          <span>Concluir</span>
        </Button>
      </DialogFooter>
    </div>
  );
}

export function AvailabilityManagerDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  tutors = [],
  dogs = [],
  rules,
  blockedDates,
  onChanged,
}: AvailabilityManagerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Escala de Horários & Bloqueios
          </DialogTitle>
          <DialogDescription>
            Defina quais cães e tutores você atende em cada dia, configure janelas livres e bloqueios.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AvailabilityManagerBody
            key={`${rules.length}-${blockedDates.length}-${dogs.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            tutors={tutors}
            dogs={dogs}
            rules={rules}
            blockedDates={blockedDates}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
