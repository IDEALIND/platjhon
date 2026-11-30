"use client";

import * as React from "react";
import { AlertTriangle, Camera, CheckSquare, Clock, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateRecife } from "@/lib/utils/formatters";
import { TaskAssignDialog } from "@/modules/tasks/components/task-assign-dialog";
import { TaskDetailDialog } from "@/modules/tasks/components/task-detail-dialog";
import {
  fetchTaskAssignmentsPage,
  fetchTaskTemplates,
} from "@/modules/tasks/tasks-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import {
  isTaskAssignmentOverdue,
  type TaskAssignmentRecord,
  type TaskAssignmentStatus,
  type TaskTemplateRecord,
} from "@/types/tasks-services";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_LABELS: Record<TaskAssignmentStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  submitted: "Enviada",
  approved: "Aprovada",
  needs_revision: "Correção",
  cancelled: "Cancelada",
};

interface DogTasksSectionProps {
  dog: DogRecord;
  tutor: TutorRecord | null;
  orgId: string;
  actorUid: string;
  isAdmin: boolean;
}

export function DogTasksSection({
  dog,
  tutor,
  orgId,
  actorUid,
  isAdmin,
}: DogTasksSectionProps) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [assignments, setAssignments] = React.useState<TaskAssignmentRecord[]>([]);
  const [templates, setTemplates] = React.useState<TaskTemplateRecord[]>([]);
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [activeTask, setActiveTask] = React.useState<TaskAssignmentRecord | null>(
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
      fetchTaskAssignmentsPage({
        orgId,
        tutorId: isAdmin ? null : dog.tutorId,
        dogId: dog.id,
        pageSize: 30,
      }),
      isAdmin
        ? fetchTaskTemplates(orgId)
        : Promise.resolve<TaskTemplateRecord[]>([]),
    ])
      .then(([assignPage, tplList]) => {
        if (!active) return;
        setAssignments(assignPage.items);
        setTemplates(tplList);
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
          Tarefas de {dog.name} ({assignments.length})
        </h3>
        {isAdmin && (
          <Button
            type="button"
            size="sm"
            onClick={() => setAssignOpen(true)}
            className="h-9 rounded-xl text-xs"
          >
            <Plus className="size-3.5" />
            <span>Nova tarefa</span>
          </Button>
        )}
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          compact
          title={`Nenhuma tarefa atribuída a ${dog.name}`}
          description="Atividades com prazo, frequência e comprovação por foto ou vídeo aparecerão aqui."
          actionLabel={isAdmin ? "Designar tarefa" : undefined}
          onAction={isAdmin ? () => setAssignOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-3">
          {assignments.map((item) => {
            const overdue = isTaskAssignmentOverdue(item);
            return (
              <div
                key={item.id}
                className="card-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.status === "approved"
                          ? "default"
                          : item.status === "needs_revision"
                          ? "destructive"
                          : "secondary"
                      }
                      className="rounded-full text-[10px]"
                    >
                      {STATUS_LABELS[item.status]}
                    </Badge>
                    {overdue && (
                      <Badge
                        variant="destructive"
                        className="rounded-full text-[10px] gap-1"
                      >
                        <AlertTriangle className="size-3" />
                        <span>Atrasada</span>
                      </Badge>
                    )}
                    {item.requiresProof && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Camera className="size-3 text-sage" />
                        <span>Comprovação</span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Clock className="size-3" />
                    <span>Prazo: {formatDateRecife(item.dueAt)}</span>
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTask(item)}
                  className="h-9 rounded-xl text-xs shrink-0"
                >
                  {isAdmin
                    ? item.status === "submitted"
                      ? "Revisar"
                      : "Detalhes"
                    : "Abrir"}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && tutor && (
        <TaskAssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          orgId={orgId}
          actorUid={actorUid}
          tutors={[tutor]}
          dogs={[dog]}
          templates={templates}
          defaultTutorId={tutor.id}
          defaultDogId={dog.id}
          onCreated={reload}
        />
      )}

      <TaskDetailDialog
        assignment={activeTask}
        dogName={dog.name}
        tutorName={tutor?.name}
        open={Boolean(activeTask)}
        onOpenChange={(next) => {
          if (!next) setActiveTask(null);
        }}
        orgId={orgId}
        actorUid={actorUid}
        isAdmin={isAdmin}
        onChanged={reload}
      />
    </div>
  );
}
