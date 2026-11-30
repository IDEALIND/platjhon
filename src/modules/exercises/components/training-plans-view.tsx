"use client";

import * as React from "react";
import { ClipboardList, Dog as DogIcon, Plus } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  fetchDogsByTutor,
  fetchDogsPage,
  fetchTutorsPage,
} from "@/modules/crm/crm-service";
import { PlanDetailPanel } from "@/modules/exercises/components/plan-detail-panel";
import { TrainingPlanFormDialog } from "@/modules/exercises/components/training-plan-form-dialog";
import {
  fetchActiveExercisesDirectory,
  fetchExerciseCategories,
  fetchPlanCompletions,
  fetchPlanExercises,
  fetchTrainingPlansPage,
  updateTrainingPlanStatus,
} from "@/modules/exercises/exercises-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type {
  ExerciseCompletionRecord,
  ExerciseRecord,
  PlanExerciseRecord,
  TrainingPlanRecord,
  TrainingPlanStatus,
} from "@/types/exercises";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

const PLAN_STATUS_LABELS: Record<TrainingPlanStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  paused: "Pausado",
  completed: "Concluído",
  archived: "Arquivado",
};

export function TrainingPlansView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;
  const isAdmin = mode === "admin";
  const actorRole: "owner" | "trainer" | "tutor" =
    claims.role === "owner" || claims.role === "trainer" ? claims.role : "tutor";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [dogFilter, setDogFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<TrainingPlanStatus | "all">(
    "all"
  );
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>("");
  const [createOpen, setCreateOpen] = React.useState(false);

  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [exercises, setExercises] = React.useState<ExerciseRecord[]>([]);
  const [categoriesById, setCategoriesById] = React.useState<Record<string, string>>(
    {}
  );
  const [plans, setPlans] = React.useState<TrainingPlanRecord[]>([]);
  const [planItems, setPlanItems] = React.useState<PlanExerciseRecord[]>([]);
  const [planCompletions, setPlanCompletions] = React.useState<
    ExerciseCompletionRecord[]
  >([]);

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [detailResolvedKey, setDetailResolvedKey] = React.useState<string | null>(
    null
  );
  const [error, setError] = React.useState<string | null>(null);

  const listQueryKey = orgId
    ? isAdmin
      ? `admin:${orgId}:${dogFilter}:${statusFilter}:${refreshTick}`
      : tutorId
      ? `tutor:${orgId}:${tutorId}:${dogFilter}:${refreshTick}`
      : null
    : null;

  const loadingList = Boolean(listQueryKey) && resolvedKey !== listQueryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!listQueryKey || !orgId) return;
    let active = true;

    (async () => {
      const [tutorsRes, dogsList, exDir, cats, plansPage] = await Promise.all([
        isAdmin ? fetchTutorsPage({ orgId, pageSize: 100 }) : Promise.resolve(null),
        isAdmin
          ? fetchDogsPage({ orgId, pageSize: 100 }).then((r) => r.items)
          : tutorId
          ? fetchDogsByTutor({ orgId, tutorId })
          : Promise.resolve<DogRecord[]>([]),
        fetchActiveExercisesDirectory(orgId),
        fetchExerciseCategories(orgId),
        fetchTrainingPlansPage({
          orgId,
          tutorId: isAdmin ? null : tutorId,
          dogId: dogFilter !== "all" ? dogFilter : undefined,
          statusFilter: isAdmin ? statusFilter : "all",
          pageSize: 50,
        }),
      ]);

      if (!active) return;

      const catMap: Record<string, string> = {};
      for (const c of cats) catMap[c.id] = c.name;

      setTutors(tutorsRes?.items ?? []);
      setDogs(dogsList);
      setExercises(exDir);
      setCategoriesById(catMap);
      setPlans(plansPage.items);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os planos de treinamento."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(listQueryKey);
      });

    return () => {
      active = false;
    };
  }, [listQueryKey, orgId, isAdmin, tutorId, dogFilter, statusFilter]);

  const visiblePlans = React.useMemo(() => {
    if (isAdmin) return plans;
    return plans.filter((p) => {
      if (p.status === "draft" || p.status === "archived") return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
  }, [plans, isAdmin, statusFilter]);

  const activePlan =
    visiblePlans.find((p) => p.id === selectedPlanId) ?? visiblePlans[0] ?? null;

  const detailQueryKey =
    orgId && activePlan ? `${orgId}:${activePlan.id}:${refreshTick}` : null;
  const loadingDetail =
    Boolean(detailQueryKey) && detailResolvedKey !== detailQueryKey;

  React.useEffect(() => {
    if (!detailQueryKey || !orgId || !activePlan) return;
    let active = true;

    (async () => {
      const [itemsRes, compsRes] = await Promise.all([
        fetchPlanExercises({
          orgId,
          planId: activePlan.id,
          tutorId: isAdmin ? null : tutorId,
        }),
        fetchPlanCompletions({
          orgId,
          planId: activePlan.id,
          tutorId: isAdmin ? null : tutorId,
        }),
      ]);

      if (!active) return;
      setPlanItems(itemsRes);
      setPlanCompletions(compsRes);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os exercícios deste plano."
        );
      })
      .finally(() => {
        if (active) setDetailResolvedKey(detailQueryKey);
      });

    return () => {
      active = false;
    };
  }, [detailQueryKey, orgId, activePlan, isAdmin, tutorId]);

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

  const exercisesById = React.useMemo(() => {
    const map: Record<string, ExerciseRecord> = {};
    for (const e of exercises) map[e.id] = e;
    return map;
  }, [exercises]);

  async function handlePlanStatusChange(
    planId: string,
    nextStatus: TrainingPlanStatus
  ) {
    setError(null);
    try {
      await updateTrainingPlanStatus(planId, nextStatus);
      reload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar status do plano."
      );
    }
  }

  const activeDogName =
    dogFilter === "all"
      ? "Todos os cães"
      : dogsById[dogFilter]?.name ?? "Cão selecionado";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planos de Treinamento"
        description={
          isAdmin
            ? "Estruture planos individuais por cão com metas de frequência, repetições e evolução baseada em execuções reais."
            : "Acompanhe os planos do seu cão, assista às demonstrações e registre suas práticas diárias."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: "Planos de Treinamento" },
        ]}
        actions={
          isAdmin ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={dogs.length === 0 || exercises.length === 0}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>Novo plano</span>
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {isAdmin && !loadingList && exercises.length === 0 && (
        <div className="rounded-2xl border border-primary/25 bg-sage-soft/40 p-4 text-xs text-foreground">
          Antes de montar um plano individual, adicione exercícios (ou importe os 5 comandos base) em{" "}
          <a href="/admin/exercicios" className="font-semibold text-primary underline">
            Biblioteca de Exercícios
          </a>
          .
        </div>
      )}

      {/* Filtros */}
      <section className="card-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 w-full sm:max-w-xs">
          <Label htmlFor="plans-dog-filter" className="text-xs font-medium">
            Filtrar por cão
          </Label>
          <Select
            value={dogFilter}
            onValueChange={(next) => {
              if (next) setDogFilter(next);
            }}
          >
            <SelectTrigger id="plans-dog-filter" className="h-11 rounded-xl bg-background">
              <SelectValue>{activeDogName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os cães</SelectItem>
              {dogs.map((dog) => (
                <SelectItem key={dog.id} value={dog.id}>
                  {dog.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            isAdmin
              ? (["all", "active", "paused", "completed", "draft", "archived"] as const)
              : (["all", "active", "completed"] as const)
          ).map((st) => (
            <Button
              key={st}
              type="button"
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              onClick={() => setStatusFilter(st)}
              className="h-10 rounded-xl text-xs"
            >
              {st === "all" ? "Todos" : PLAN_STATUS_LABELS[st]}
            </Button>
          ))}
        </div>
      </section>

      {loadingList ? (
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : dogs.length === 0 ? (
        <EmptyState
          icon={DogIcon}
          title="Nenhum cão disponível"
          description={
            isAdmin
              ? "Cadastre um tutor e um cão antes de montar o plano de treinamento."
              : "Seu cão aparecerá aqui assim que for vinculado pelo adestrador."
          }
          actionLabel={isAdmin ? "Gerenciar Cães" : "Meus cães"}
          actionHref={isAdmin ? "/admin/caes" : "/tutor/caes"}
        />
      ) : visiblePlans.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nenhum plano de treinamento encontrado"
          description={
            isAdmin
              ? "Monte um plano individual com os exercícios e metas semanais para este cão."
              : "Assim que o adestrador publicar seu plano individual de treinamento, você verá os exercícios aqui."
          }
          actionLabel={
            isAdmin && exercises.length > 0 ? "Criar primeiro plano" : undefined
          }
          onAction={isAdmin && exercises.length > 0 ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
          {/* Lista de planos */}
          <aside className="space-y-3">
            {visiblePlans.map((plan) => {
              const isSelected = activePlan?.id === plan.id;
              const dog = dogsById[plan.dogId];
              const tutorName = tutorsById[plan.tutorId];
              const pct = plan.progressPercent ?? 0;

              return (
                <div
                  key={plan.id}
                  onClick={() => setSelectedPlanId(plan.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedPlanId(plan.id);
                    }
                  }}
                  className={cn(
                    "card-surface rounded-2xl p-4 space-y-2.5 cursor-pointer transition-all text-left",
                    isSelected
                      ? "border-primary ring-1 ring-primary/30 bg-sage-soft/20"
                      : "hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={plan.status === "active" ? "default" : "outline"}
                      className="rounded-full text-[10px]"
                    >
                      {PLAN_STATUS_LABELS[plan.status]}
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                      {pct}%
                    </span>
                  </div>

                  <div>
                    <p className="font-heading text-sm font-semibold text-foreground leading-snug">
                      {plan.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {dog?.name ?? "Cão"}
                      {tutorName && isAdmin ? ` · ${tutorName}` : ""}
                      {plan.startDate ? ` · ${formatDateRecife(plan.startDate)}` : ""}
                    </p>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>

                  {isAdmin && isSelected && (
                    <div
                      className="flex flex-wrap gap-1.5 pt-1 border-t border-border/60"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {(["active", "paused", "completed", "archived"] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void handlePlanStatusChange(plan.id, st)}
                            disabled={plan.status === st}
                            className={cn(
                              "px-2 py-1 rounded-lg text-[10px] font-medium transition-colors",
                              plan.status === st
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {PLAN_STATUS_LABELS[st]}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </aside>

          {/* Detalhe + execuções reais do plano selecionado */}
          <div className="min-w-0">
            {loadingDetail ? (
              <div className="space-y-4">
                <Skeleton className="h-44 rounded-2xl" />
                <Skeleton className="h-56 rounded-2xl" />
              </div>
            ) : activePlan && orgId && user ? (
              <PlanDetailPanel
                plan={activePlan}
                items={planItems}
                completions={planCompletions}
                exercisesById={exercisesById}
                categoriesById={categoriesById}
                dogName={dogsById[activePlan.dogId]?.name}
                tutorName={tutorsById[activePlan.tutorId]}
                isAdmin={isAdmin}
                orgId={orgId}
                actorUid={user.uid}
                actorRole={actorRole}
                onReload={reload}
              />
            ) : null}
          </div>
        </div>
      )}

      {isAdmin && orgId && user && (
        <TrainingPlanFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          orgId={orgId}
          actorUid={user.uid}
          tutors={tutors}
          dogs={dogs}
          exercises={exercises}
          defaultDogId={dogFilter !== "all" ? dogFilter : undefined}
          onSaved={(newPlanId) => {
            setSelectedPlanId(newPlanId);
            reload();
          }}
        />
      )}
    </div>
  );
}
