"use client";

import * as React from "react";
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  ExternalLink,
  Laptop,
  MapPin,
  Plus,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  addDaysToDateStr,
  formatShortDayLabelRecife,
  formatTimeRecife,
  getDateStrRecife,
  getRecifeTodayStr,
} from "@/lib/utils/recife-time";
import {
  fetchDogsByTutor,
  fetchDogsPage,
  fetchTutorsPage,
} from "@/modules/crm/crm-service";
import { AppointmentActionDialog } from "@/modules/scheduling/components/appointment-action-dialog";
import { AppointmentBookDialog } from "@/modules/scheduling/components/appointment-book-dialog";
import { AvailabilityManagerDialog } from "@/modules/scheduling/components/availability-manager-dialog";
import {
  fetchAppointmentsList,
  fetchAvailabilityRules,
  fetchBlockedDates,
  fetchOrgSlotLocks,
} from "@/modules/scheduling/scheduling-service";
import { fetchServices } from "@/modules/services/services-catalog-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import {
  APPOINTMENT_MODALITY_LABELS,
  APPOINTMENT_STATUS_LABELS,
  type AppointmentModality,
  type AppointmentRecord,
  type AvailabilityRuleRecord,
  type BlockedDateRecord,
  type SlotLockRecord,
} from "@/types/scheduling";
import type { ServiceRecord } from "@/types/tasks-services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type AgendaTabFilter = "today" | "pending" | "confirmed" | "upcoming" | "history" | "all";

export function AppointmentsView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;
  const isAdmin = mode === "admin";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [tabFilter, setTabFilter] = React.useState<AgendaTabFilter>(
    isAdmin ? "today" : "upcoming"
  );
  const [modalityFilter, setModalityFilter] = React.useState<
    AppointmentModality | "all"
  >("all");

  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [services, setServices] = React.useState<ServiceRecord[]>([]);
  const [rules, setRules] = React.useState<AvailabilityRuleRecord[]>([]);
  const [blockedDates, setBlockedDates] = React.useState<BlockedDateRecord[]>([]);
  const [slotLocks, setSlotLocks] = React.useState<SlotLockRecord[]>([]);
  const [appointments, setAppointments] = React.useState<AppointmentRecord[]>([]);

  const [availabilityOpen, setAvailabilityOpen] = React.useState(false);
  const [bookOpen, setBookOpen] = React.useState(false);
  const [activeAppointment, setActiveAppointment] =
    React.useState<AppointmentRecord | null>(null);

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId
    ? isAdmin
      ? `admin:${orgId}:${refreshTick}`
      : tutorId
      ? `tutor:${orgId}:${tutorId}:${refreshTick}`
      : null
    : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    (async () => {
      const [
        tutorsRes,
        dogsList,
        servicesList,
        rulesList,
        blocksList,
        locksList,
        apptsList,
      ] = await Promise.all([
        isAdmin ? fetchTutorsPage({ orgId, pageSize: 100 }) : Promise.resolve(null),
        isAdmin
          ? fetchDogsPage({ orgId, pageSize: 100 }).then((r) => r.items)
          : tutorId
          ? fetchDogsByTutor({ orgId, tutorId })
          : Promise.resolve<DogRecord[]>([]),
        fetchServices({ orgId, onlyActive: true }),
        fetchAvailabilityRules(orgId),
        fetchBlockedDates(orgId),
        fetchOrgSlotLocks(orgId),
        fetchAppointmentsList({ orgId, tutorId: isAdmin ? null : tutorId }),
      ]);

      if (!active) return;
      setTutors(tutorsRes?.items ?? []);
      setDogs(dogsList);
      setServices(servicesList);
      setRules(rulesList);
      setBlockedDates(blocksList);
      setSlotLocks(locksList);
      setAppointments(apptsList);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os agendamentos."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isAdmin, tutorId]);

  const todayStr = getRecifeTodayStr();

  const counts = React.useMemo(() => {
    let today = 0;
    let pending = 0;
    let confirmed = 0;
    let completed = 0;
    for (const a of appointments) {
      if (
        getDateStrRecife(a.startAt) === todayStr &&
        (a.status === "confirmed" || a.status === "pending")
      ) {
        today += 1;
      }
      if (a.status === "pending" || a.status === "reschedule_requested") {
        pending += 1;
      } else if (a.status === "confirmed") {
        confirmed += 1;
      } else if (a.status === "completed") {
        completed += 1;
      }
    }
    return { today, pending, confirmed, completed };
  }, [appointments, todayStr]);

  const filteredAppointments = React.useMemo(() => {
    return appointments.filter((a) => {
      if (modalityFilter !== "all" && a.modality !== modalityFilter) return false;

      if (tabFilter === "today") {
        return getDateStrRecife(a.startAt) === todayStr;
      }
      if (tabFilter === "pending") {
        return a.status === "pending" || a.status === "reschedule_requested";
      }
      if (tabFilter === "confirmed") {
        return a.status === "confirmed";
      }
      if (tabFilter === "upcoming") {
        return (
          a.status === "confirmed" ||
          a.status === "pending" ||
          a.status === "reschedule_requested"
        );
      }
      if (tabFilter === "history") {
        return (
          a.status === "completed" ||
          a.status === "cancelled" ||
          a.status === "rejected" ||
          a.status === "no_show"
        );
      }
      return true;
    });
  }, [appointments, tabFilter, modalityFilter, todayStr]);

  const tutorsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tutors) map[t.id] = t.name;
    return map;
  }, [tutors]);

  const dogsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of dogs) map[d.id] = d.name;
    return map;
  }, [dogs]);

  const servicesById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of services) map[s.id] = s.name;
    return map;
  }, [services]);

  const tutorRescheduleRequests = React.useMemo(
    () =>
      appointments.filter(
        (a) =>
          a.status === "reschedule_requested" &&
          a.rescheduleRequestedBy === "tutor"
      ),
    [appointments]
  );

  const [selectedRosterDay, setSelectedRosterDay] = React.useState(() =>
    getRecifeTodayStr()
  );

  const quickRosterDays = React.useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToDateStr(todayStr, i)),
    [todayStr]
  );

  const dayRosterAppointments = React.useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            getDateStrRecife(a.startAt) === selectedRosterDay &&
            a.status !== "cancelled" &&
            a.status !== "rejected"
        )
        .sort((a, b) => a.startAt.toMillis() - b.startAt.toMillis()),
    [appointments, selectedRosterDay]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Agenda e Agendamentos" : "Agendamentos"}
        description={
          isAdmin
            ? "Gerencie atendimentos presenciais e online com aprovação transacional anti-conflito no fuso America/Recife."
            : "Escolha seu cão, modalidade, data e horário livre e acompanhe confirmações e links online."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: isAdmin ? "Agenda" : "Agendamentos" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setAvailabilityOpen(true)}
                className="h-10 rounded-xl bg-card"
              >
                <SlidersHorizontal className="size-4 text-primary" />
                <span>Horários & Bloqueios</span>
              </Button>
            )}
            <Button
              type="button"
              onClick={() => setBookOpen(true)}
              disabled={dogs.length === 0}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>{isAdmin ? "Novo atendimento" : "Solicitar agendamento"}</span>
            </Button>
          </div>
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {isAdmin && tutorRescheduleRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BellRing className="size-4.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-foreground">
                {tutorRescheduleRequests.length === 1
                  ? "1 cliente solicitou troca de horário"
                  : `${tutorRescheduleRequests.length} clientes solicitaram troca de horário`}
              </p>
              <p className="text-xs text-muted-foreground">
                Revise o novo horário pedido para aprovar ou manter o horário original.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveAppointment(tutorRescheduleRequests[0])}
              className="h-9 rounded-xl text-xs"
            >
              Revisar agora
            </Button>
            {tutorRescheduleRequests.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setTabFilter("pending")}
                className="h-9 rounded-xl text-xs bg-background"
              >
                Ver todos ({tutorRescheduleRequests.length})
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Indicadores reais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Atendimentos hoje
          </p>
          <p className="font-heading text-2xl font-semibold text-primary mt-1 tabular-nums">
            {counts.today}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Pendentes
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {counts.pending}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Confirmados
          </p>
          <p className="font-heading text-2xl font-semibold text-primary mt-1 tabular-nums">
            {counts.confirmed}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Concluídos
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {counts.completed}
          </p>
        </div>
      </div>

      {/* Visão diária clara para o adestrador: quais cães e tutores atendo neste dia */}
      {isAdmin && (
        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                Cães e tutores atendidos no dia
              </h2>
              <p className="text-xs text-muted-foreground">
                Selecione qualquer dia para ver sua escala em ordem de horário.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={selectedRosterDay}
                onChange={(e) => {
                  if (e.target.value) setSelectedRosterDay(e.target.value);
                }}
                className="h-9 w-36 rounded-xl text-xs bg-background"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAvailabilityOpen(true)}
                className="h-9 rounded-xl text-xs shrink-0"
              >
                <Plus className="size-3.5" />
                <span>Montar escala</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickRosterDays.map((d, idx) => {
              const active = d === selectedRosterDay;
              const label =
                idx === 0
                  ? "Hoje"
                  : idx === 1
                  ? "Amanhã"
                  : formatShortDayLabelRecife(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedRosterDay(d)}
                  className={
                    active
                      ? "rounded-xl px-3 py-1.5 text-xs font-semibold bg-primary text-primary-foreground"
                      : "rounded-xl px-3 py-1.5 text-xs font-medium border border-border bg-background text-muted-foreground hover:text-foreground"
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          {dayRosterAppointments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-5 text-center text-xs text-muted-foreground">
              Nenhum cão agendado para {formatShortDayLabelRecife(selectedRosterDay)}. Clique em{" "}
              <strong className="text-foreground">Montar escala</strong> para definir os cães e tutores deste dia.
            </div>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border bg-background overflow-hidden">
              {dayRosterAppointments.map((appt) => (
                <button
                  key={appt.id}
                  type="button"
                  onClick={() => setActiveAppointment(appt)}
                  className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-muted/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-primary shrink-0">
                      {formatTimeRecife(appt.startAt)}–{formatTimeRecife(appt.endAt)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
                        {dogsById[appt.dogId] ?? "Cão"}
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · Tutor: {tutorsById[appt.tutorId] ?? "Cliente"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {appt.recurrenceGroupId && (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        Fixo
                      </Badge>
                    )}
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      {APPOINTMENT_MODALITY_LABELS[appt.modality]}
                    </Badge>
                    <Badge
                      variant={appt.status === "confirmed" ? "default" : "outline"}
                      className="rounded-full text-[10px]"
                    >
                      {APPOINTMENT_STATUS_LABELS[appt.status]}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filtros */}
      <section className="card-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(isAdmin
            ? ([
                ["today", "Hoje"],
                ["pending", "Pendentes"],
                ["confirmed", "Confirmados"],
                ["all", "Todos"],
              ] as const)
            : ([
                ["upcoming", "Próximos"],
                ["pending", "Pendentes"],
                ["history", "Histórico"],
              ] as const)
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={tabFilter === key ? "default" : "outline"}
              onClick={() => setTabFilter(key)}
              className="h-9 rounded-xl text-xs"
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "in_person", "online"] as const).map((mod) => (
            <Button
              key={mod}
              type="button"
              size="sm"
              variant={modalityFilter === mod ? "secondary" : "ghost"}
              onClick={() => setModalityFilter(mod)}
              className="h-9 rounded-xl text-xs"
            >
              {mod === "all" ? "Presencial + Online" : APPOINTMENT_MODALITY_LABELS[mod]}
            </Button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : filteredAppointments.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nenhum agendamento nesta visualização"
          description={
            isAdmin
              ? rules.length === 0
                ? "Configure suas janelas de horários e bloqueios ou registre o primeiro atendimento."
                : "Nenhum atendimento encontrado com os filtros selecionados."
              : "Solicite um atendimento presencial ou online escolhendo um dos horários disponíveis."
          }
          actionLabel={
            isAdmin
              ? rules.length === 0
                ? "Configurar horários"
                : "Novo atendimento"
              : dogs.length > 0
              ? "Solicitar agendamento"
              : undefined
          }
          onAction={
            isAdmin
              ? rules.length === 0
                ? () => setAvailabilityOpen(true)
                : () => setBookOpen(true)
              : dogs.length > 0
              ? () => setBookOpen(true)
              : undefined
          }
        />
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredAppointments.map((appt) => {
            const dogName = dogsById[appt.dogId];
            const tutorName = tutorsById[appt.tutorId];
            const serviceName = appt.serviceId
              ? servicesById[appt.serviceId]
              : undefined;

            return (
              <article
                key={appt.id}
                className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        appt.status === "confirmed" || appt.status === "completed"
                          ? "default"
                          : appt.status === "cancelled" || appt.status === "rejected"
                          ? "destructive"
                          : "secondary"
                      }
                      className="rounded-full text-[11px]"
                    >
                      {APPOINTMENT_STATUS_LABELS[appt.status]}
                    </Badge>
                    <Badge variant="outline" className="rounded-full text-[10px] gap-1">
                      {appt.modality === "online" ? (
                        <Laptop className="size-3" />
                      ) : (
                        <MapPin className="size-3" />
                      )}
                      <span>{APPOINTMENT_MODALITY_LABELS[appt.modality]}</span>
                    </Badge>
                    {appt.recurrenceGroupId && (
                      <Badge variant="outline" className="rounded-full text-[10px] gap-1 border-primary/30 text-primary">
                        <Repeat className="size-2.5" />
                        <span>Horário fixo</span>
                      </Badge>
                    )}
                    {appt.status === "reschedule_requested" &&
                      appt.rescheduleRequestedBy === "tutor" && (
                        <Badge className="rounded-full text-[10px] gap-1 bg-amber-600 text-white hover:bg-amber-600">
                          <BellRing className="size-2.5" />
                          <span>Troca solicitada</span>
                        </Badge>
                      )}
                    {serviceName && (
                      <span className="text-[11px] text-muted-foreground ml-auto truncate max-w-44">
                        {serviceName}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="font-heading text-base font-semibold text-foreground flex items-center gap-1.5">
                      <CalendarClock className="size-4 text-primary shrink-0" />
                      <span>
                        {formatDateRecife(appt.startAt)} · {formatTimeRecife(appt.startAt)}–
                        {formatTimeRecife(appt.endAt)}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {dogName ? `Cão: ${dogName}` : "Cão"}
                      {tutorName && isAdmin ? ` · Tutor: ${tutorName}` : ""}
                    </p>
                    {appt.status === "reschedule_requested" &&
                      appt.rescheduleRequestedBy === "tutor" &&
                      appt.requestedStartAt && (
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-300 mt-1">
                          Novo horário pedido: {formatDateRecife(appt.requestedStartAt)} ·{" "}
                          {formatTimeRecife(appt.requestedStartAt)}
                        </p>
                      )}
                  </div>

                  {appt.meetingUrl && appt.status === "confirmed" && (
                    <a
                      href={appt.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>Abrir videochamada</span>
                    </a>
                  )}
                </div>

                <div className="flex items-center justify-end pt-3 border-t border-border/70">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveAppointment(appt)}
                    className="h-9 rounded-xl text-xs"
                  >
                    {isAdmin
                      ? appt.status === "pending"
                        ? "Aprovar / Gerenciar"
                        : "Gerenciar"
                      : "Ver detalhes"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isAdmin && orgId && user && (
        <AvailabilityManagerDialog
          open={availabilityOpen}
          onOpenChange={setAvailabilityOpen}
          orgId={orgId}
          actorUid={user.uid}
          tutors={tutors}
          dogs={dogs}
          rules={rules}
          blockedDates={blockedDates}
          onChanged={reload}
        />
      )}

      {orgId && user && (
        <AppointmentBookDialog
          open={bookOpen}
          onOpenChange={setBookOpen}
          mode={mode}
          orgId={orgId}
          actorUid={user.uid}
          fixedTutorId={isAdmin ? undefined : tutorId ?? undefined}
          tutors={tutors}
          dogs={dogs}
          services={services}
          rules={rules}
          blockedDates={blockedDates}
          slotLocks={slotLocks}
          onSaved={reload}
        />
      )}

      {user && (
        <AppointmentActionDialog
          appointment={activeAppointment}
          dogName={
            activeAppointment ? dogsById[activeAppointment.dogId] : undefined
          }
          tutorName={
            activeAppointment ? tutorsById[activeAppointment.tutorId] : undefined
          }
          serviceName={
            activeAppointment?.serviceId
              ? servicesById[activeAppointment.serviceId]
              : undefined
          }
          open={Boolean(activeAppointment)}
          onOpenChange={(next) => {
            if (!next) setActiveAppointment(null);
          }}
          actorUid={user.uid}
          isAdmin={isAdmin}
          rules={rules}
          blockedDates={blockedDates}
          slotLocks={slotLocks}
          onChanged={reload}
        />
      )}
    </div>
  );
}
