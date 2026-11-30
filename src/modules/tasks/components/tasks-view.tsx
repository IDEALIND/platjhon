"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CheckSquare,
  Clock,
  Plus,
  Search,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  fetchDogsByTutor,
  fetchDogsPage,
  fetchTutorsPage,
} from "@/modules/crm/crm-service";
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
  type TaskRecurrence,
  type TaskTemplateRecord,
} from "@/types/tasks-services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_LABELS: Record<TaskAssignmentStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  submitted: "Enviada",
  approved: "Aprovada",
  needs_revision: "Correção",
  cancelled: "Cancelada",
};

const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  once: "Única",
  daily: "Diária",
  weekly: "Semanal",
  custom: "Personalizada",
};

type TaskFilterKey =
  | "all"
  | "open"
  | "submitted"
  | "overdue"
  | "approved"
  | "needs_revision";

export function TasksView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;
  const isAdmin = mode === "admin";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [dogFilter, setDogFilter] = React.useState("all");
  const [filterTab, setFilterTab] = React.useState<TaskFilterKey>("all");
  const [searchTerm, setSearchTerm] = React.useState("");

  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [templates, setTemplates] = React.useState<TaskTemplateRecord[]>([]);
  const [assignments, setAssignments] = React.useState<TaskAssignmentRecord[]>([]);

  const [assignOpen, setAssignOpen] = React.useState(false);
  const [activeAssignment, setActiveAssignment] =
    React.useState<TaskAssignmentRecord | null>(null);

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId
    ? isAdmin
      ? `admin:${orgId}:${dogFilter}:${refreshTick}`
      : tutorId
      ? `tutor:${orgId}:${tutorId}:${dogFilter}:${refreshTick}`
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
      const [tutorsRes, dogsList, templatesList, assignPage] = await Promise.all([
        isAdmin ? fetchTutorsPage({ orgId, pageSize: 100 }) : Promise.resolve(null),
        isAdmin
          ? fetchDogsPage({ orgId, pageSize: 100 }).then((r) => r.items)
          : tutorId
          ? fetchDogsByTutor({ orgId, tutorId })
          : Promise.resolve<DogRecord[]>([]),
        isAdmin
          ? fetchTaskTemplates(orgId)
          : Promise.resolve<TaskTemplateRecord[]>([]),
        fetchTaskAssignmentsPage({
          orgId,
          tutorId: isAdmin ? null : tutorId,
          dogId: dogFilter !== "all" ? dogFilter : undefined,
          pageSize: 60,
        }),
      ]);

      if (!active) return;
      setTutors(tutorsRes?.items ?? []);
      setDogs(dogsList);
      setTemplates(templatesList);
      setAssignments(assignPage.items);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as tarefas."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isAdmin, tutorId, dogFilter]);

  const tutorsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tutors) map[t.id] = t.name;
    return map;
  }, [tutors]);

  const dogsById = React.useMemo(() => {
    const map: Record<string, DogRecord> = {};
    for (const d of dogs) map[d.id] = d;
    return map;
  }, [dogs]);

  const counts = React.useMemo(() => {
    let open = 0;
    let submitted = 0;
    let overdue = 0;
    let approved = 0;
    for (const item of assignments) {
      if (isTaskAssignmentOverdue(item)) overdue += 1;
      if (item.status === "pending" || item.status === "in_progress" || item.status === "needs_revision") {
        open += 1;
      } else if (item.status === "submitted") {
        submitted += 1;
      } else if (item.status === "approved") {
        approved += 1;
      }
    }
    return { open, submitted, overdue, approved };
  }, [assignments]);

  const filteredAssignments = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assignments.filter((item) => {
      if (filterTab === "open") {
        if (
          item.status !== "pending" &&
          item.status !== "in_progress" &&
          item.status !== "needs_revision"
        ) {
          return false;
        }
      } else if (filterTab === "submitted" && item.status !== "submitted") {
        return false;
      } else if (filterTab === "approved" && item.status !== "approved") {
        return false;
      } else if (
        filterTab === "needs_revision" &&
        item.status !== "needs_revision"
      ) {
        return false;
      } else if (filterTab === "overdue" && !isTaskAssignmentOverdue(item)) {
        return false;
      }

      if (!q) return true;
      const dogName = dogsById[item.dogId]?.name?.toLowerCase() ?? "";
      const tutorName = tutorsById[item.tutorId]?.toLowerCase() ?? "";
      return (
        item.title.toLowerCase().includes(q) ||
        dogName.includes(q) ||
        tutorName.includes(q)
      );
    });
  }, [assignments, filterTab, searchTerm, dogsById, tutorsById]);

  const activeDogName =
    dogFilter === "all"
      ? "Todos os cães"
      : dogsById[dogFilter]?.name ?? "Cão selecionado";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tarefas"
        description={
          isAdmin
            ? "Designe atividades práticas para um ou mais cães com prazo, recorrência, comprovação e revisão."
            : "Acompanhe suas atividades do dia, envie fotos ou vídeos pela câmera/galeria e veja o retorno do adestrador."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: "Tarefas" },
        ]}
        actions={
          isAdmin ? (
            <Button
              type="button"
              onClick={() => setAssignOpen(true)}
              disabled={dogs.length === 0}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>Designar tarefa</span>
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {/* Indicadores reais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Em aberto
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {counts.open}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            {isAdmin ? "Para revisar" : "Aguardando retorno"}
          </p>
          <p className="font-heading text-2xl font-semibold text-primary mt-1 tabular-nums">
            {counts.submitted}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Atrasadas
          </p>
          <p className="font-heading text-2xl font-semibold text-destructive mt-1 tabular-nums">
            {counts.overdue}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Aprovadas
          </p>
          <p className="font-heading text-2xl font-semibold text-primary mt-1 tabular-nums">
            {counts.approved}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <section className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar tarefa, cão ou tutor..."
              className="h-11 pl-10 rounded-xl bg-background"
            />
          </div>

          <Select
            value={dogFilter}
            onValueChange={(next) => {
              if (next) setDogFilter(next);
            }}
          >
            <SelectTrigger className="h-11 sm:w-56 rounded-xl bg-background">
              <SelectValue>{activeDogName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os cães</SelectItem>
              {dogs.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Todas"],
              ["open", "Em aberto"],
              ["submitted", isAdmin ? "Enviadas" : "Aguardando análise"],
              ["overdue", "Atrasadas"],
              ["needs_revision", "Correção"],
              ["approved", "Aprovadas"],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={filterTab === key ? "default" : "outline"}
              onClick={() => setFilterTab(key)}
              className="h-9 rounded-xl text-xs"
            >
              {label}
            </Button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : filteredAssignments.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Nenhuma tarefa encontrada"
          description={
            isAdmin
              ? "Designe tarefas práticas com prazo e comprovação para acompanhar a rotina em casa."
              : "Nenhuma tarefa pendente ou concluída corresponde ao filtro atual."
          }
          actionLabel={isAdmin && dogs.length > 0 ? "Designar tarefa" : undefined}
          onAction={isAdmin && dogs.length > 0 ? () => setAssignOpen(true) : undefined}
        />
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredAssignments.map((item) => {
            const overdue = isTaskAssignmentOverdue(item);
            const dogName = dogsById[item.dogId]?.name;
            const tutorName = tutorsById[item.tutorId];

            return (
              <article
                key={item.id}
                className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.status === "approved"
                          ? "default"
                          : item.status === "needs_revision"
                          ? "destructive"
                          : "secondary"
                      }
                      className="rounded-full text-[11px]"
                    >
                      {STATUS_LABELS[item.status]}
                    </Badge>
                    {overdue && (
                      <Badge
                        variant="destructive"
                        className="rounded-full text-[11px] gap-1"
                      >
                        <AlertTriangle className="size-3" />
                        <span>Atrasada</span>
                      </Badge>
                    )}
                    {item.recurrence && (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        {RECURRENCE_LABELS[item.recurrence]}
                      </Badge>
                    )}
                    {item.requiresProof && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground ml-auto">
                        <Camera className="size-3.5 text-sage" />
                        <span>Comprovação</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-heading text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {dogName ? `Cão: ${dogName}` : "Cão"}
                      {tutorName && isAdmin ? ` · Tutor: ${tutorName}` : ""}
                    </p>
                  </div>

                  {item.instructions && (
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {item.instructions}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/70">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3.5 text-sage" />
                    <span>Prazo: {formatDateRecife(item.dueAt)}</span>
                  </span>

                  <Button
                    type="button"
                    size="sm"
                    variant={
                      !isAdmin &&
                      (item.status === "pending" ||
                        item.status === "in_progress" ||
                        item.status === "needs_revision")
                        ? "default"
                        : "outline"
                    }
                    onClick={() => setActiveAssignment(item)}
                    className="h-9 rounded-xl text-xs"
                  >
                    {isAdmin ? (
                      <span>{item.status === "submitted" ? "Revisar envio" : "Detalhes"}</span>
                    ) : item.status === "approved" ? (
                      <>
                        <CheckCircle2 className="size-3.5" />
                        <span>Ver histórico</span>
                      </>
                    ) : item.status === "submitted" ? (
                      <span>Ver comprovação</span>
                    ) : (
                      <span>Executar / Comprovar</span>
                    )}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isAdmin && orgId && user && (
        <TaskAssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          orgId={orgId}
          actorUid={user.uid}
          tutors={tutors}
          dogs={dogs}
          templates={templates}
          defaultDogId={dogFilter !== "all" ? dogFilter : undefined}
          onCreated={reload}
        />
      )}

      {orgId && user && (
        <TaskDetailDialog
          assignment={activeAssignment}
          dogName={activeAssignment ? dogsById[activeAssignment.dogId]?.name : undefined}
          tutorName={
            activeAssignment ? tutorsById[activeAssignment.tutorId] : undefined
          }
          open={Boolean(activeAssignment)}
          onOpenChange={(next) => {
            if (!next) setActiveAssignment(null);
          }}
          orgId={orgId}
          actorUid={user.uid}
          isAdmin={isAdmin}
          onChanged={reload}
        />
      )}
    </div>
  );
}
