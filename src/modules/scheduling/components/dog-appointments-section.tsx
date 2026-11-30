"use client";

import * as React from "react";
import { CalendarDays, Laptop, MapPin, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateRecife } from "@/lib/utils/formatters";
import { formatTimeRecife } from "@/lib/utils/recife-time";
import { AppointmentActionDialog } from "@/modules/scheduling/components/appointment-action-dialog";
import { AppointmentBookDialog } from "@/modules/scheduling/components/appointment-book-dialog";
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
  type AppointmentRecord,
  type AvailabilityRuleRecord,
  type BlockedDateRecord,
  type SlotLockRecord,
} from "@/types/scheduling";
import type { ServiceRecord } from "@/types/tasks-services";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface DogAppointmentsSectionProps {
  dog: DogRecord;
  tutor: TutorRecord | null;
  orgId: string;
  actorUid: string;
  isAdmin: boolean;
}

export function DogAppointmentsSection({
  dog,
  tutor,
  orgId,
  actorUid,
  isAdmin,
}: DogAppointmentsSectionProps) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [appointments, setAppointments] = React.useState<AppointmentRecord[]>([]);
  const [services, setServices] = React.useState<ServiceRecord[]>([]);
  const [rules, setRules] = React.useState<AvailabilityRuleRecord[]>([]);
  const [blockedDates, setBlockedDates] = React.useState<BlockedDateRecord[]>([]);
  const [slotLocks, setSlotLocks] = React.useState<SlotLockRecord[]>([]);

  const [bookOpen, setBookOpen] = React.useState(false);
  const [activeAppt, setActiveAppt] = React.useState<AppointmentRecord | null>(
    null
  );
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);

  const queryKey = `${orgId}:${dog.id}:${isAdmin ? "admin" : dog.tutorId}:${refreshTick}`;
  const loading = resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetchAppointmentsList({
        orgId,
        tutorId: isAdmin ? null : dog.tutorId,
        dogId: dog.id,
      }),
      fetchServices({ orgId, onlyActive: true }),
      fetchAvailabilityRules(orgId),
      fetchBlockedDates(orgId),
      fetchOrgSlotLocks(orgId),
    ])
      .then(([appts, svc, r, b, locks]) => {
        if (!active) return;
        setAppointments(appts);
        setServices(svc);
        setRules(r);
        setBlockedDates(b);
        setSlotLocks(locks);
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, dog.id, dog.tutorId, isAdmin]);

  if (loading) {
    return <Skeleton className="h-44 rounded-2xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-base font-semibold text-foreground">
          Atendimentos de {dog.name} ({appointments.length})
        </h3>
        <Button
          type="button"
          size="sm"
          onClick={() => setBookOpen(true)}
          className="h-9 rounded-xl text-xs"
        >
          <Plus className="size-3.5" />
          <span>{isAdmin ? "Agendar" : "Solicitar horário"}</span>
        </Button>
      </div>

      {appointments.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          compact
          title={`Nenhum atendimento registrado para ${dog.name}`}
          description="Sessões presenciais e online aparecerão aqui após o agendamento."
          actionLabel={isAdmin ? "Novo atendimento" : "Solicitar horário"}
          onAction={() => setBookOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="card-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      appt.status === "confirmed" || appt.status === "completed"
                        ? "default"
                        : appt.status === "cancelled" || appt.status === "rejected"
                        ? "destructive"
                        : "secondary"
                    }
                    className="rounded-full text-[10px]"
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
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {formatDateRecife(appt.startAt)} · {formatTimeRecife(appt.startAt)}–
                  {formatTimeRecife(appt.endAt)} (Recife)
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveAppt(appt)}
                className="h-9 rounded-xl text-xs shrink-0"
              >
                {isAdmin ? "Gerenciar" : "Detalhes"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {tutor && (
        <AppointmentBookDialog
          open={bookOpen}
          onOpenChange={setBookOpen}
          mode={isAdmin ? "admin" : "tutor"}
          orgId={orgId}
          actorUid={actorUid}
          fixedTutorId={isAdmin ? undefined : tutor.id}
          defaultDogId={dog.id}
          tutors={[tutor]}
          dogs={[dog]}
          services={services}
          rules={rules}
          blockedDates={blockedDates}
          slotLocks={slotLocks}
          onSaved={reload}
        />
      )}

      <AppointmentActionDialog
        appointment={activeAppt}
        dogName={dog.name}
        tutorName={tutor?.name}
        open={Boolean(activeAppt)}
        onOpenChange={(next) => {
          if (!next) setActiveAppt(null);
        }}
        actorUid={actorUid}
        isAdmin={isAdmin}
        rules={rules}
        blockedDates={blockedDates}
        slotLocks={slotLocks}
        onChanged={reload}
      />
    </div>
  );
}
