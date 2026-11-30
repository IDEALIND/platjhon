"use client";

import * as React from "react";
import Link from "next/link";
import { ClipboardList, Dumbbell, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PlanDetailPanel } from "@/modules/exercises/components/plan-detail-panel";
import { TrainingPlanFormDialog } from "@/modules/exercises/components/training-plan-form-dialog";
import {
  fetchActiveExercisesDirectory,
  fetchExerciseCategories,
  fetchPlanCompletions,
  fetchPlanExercises,
  fetchTrainingPlansPage,
} from "@/modules/exercises/exercises-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type {
  ExerciseCompletionRecord,
  ExerciseRecord,
  PlanExerciseRecord,
  TrainingPlanRecord,
} from "@/types/exercises";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

interface DogPlansSectionProps {
  dog: DogRecord;
  tutor: TutorRecord | null;
  orgId: string;
  actorUid: string;
  actorRole: "owner" | "trainer" | "tutor";
  isAdmin: boolean;
}

export function DogPlansSection({
  dog,
  tutor,
  orgId,
  actorUid,
  actorRole,
  isAdmin,
}: DogPlansSectionProps) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [selectedPlanId, setSelectedPlanId] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);

  const [plans, setPlans] = React.useState<TrainingPlanRecord[]>([]);
  const [exercises, setExercises] = React.useState<ExerciseRecord[]>([]);
  const [categoriesById, setCategoriesById] = React.useState<Record<string, string>>(
    {}
  );
  const [items, setItems] = React.useState<PlanExerciseRecord[]>([]);
  const [completions, setCompletions] = React.useState<ExerciseCompletionRecord[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [detailResolvedKey, setDetailResolvedKey] = React.useState<string | null>(
    null
  );
  const [error, setError] = React.useState<string | null>(null);

  const listKey = `${orgId}:${dog.id}:${isAdmin ? "admin" : dog.tutorId}:${refreshTick}`;
  const loadingList = resolvedKey !== listKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    let active = true;

    (async () => {
      const [plansPage, exDir, cats] = await Promise.all([
        fetchTrainingPlansPage({
          orgId,
          tutorId: isAdmin ? null : dog.tutorId,
          dogId: dog.id,
          pageSize: 20,
        }),
        fetchActiveExercisesDirectory(orgId),
        fetchExerciseCategories(orgId),
      ]);

      if (!active) return;
      const catMap: Record<string, string> = {};
      for (const c of cats) catMap[c.id] = c.name;

      setPlans(plansPage.items);
      setExercises(exDir);
      setCategoriesById(catMap);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao carregar planos do cão."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(listKey);
      });

    return () => {
      active = false;
    };
  }, [listKey, orgId, dog.id, dog.tutorId, isAdmin]);

  const visiblePlans = React.useMemo(
    () =>
      isAdmin
        ? plans
        : plans.filter((p) => p.status !== "draft" && p.status !== "archived"),
    [plans, isAdmin]
  );

  const activePlan =
    visiblePlans.find((p) => p.id === selectedPlanId) ?? visiblePlans[0] ?? null;

  const detailKey = activePlan ? `${orgId}:${activePlan.id}:${refreshTick}` : null;
  const loadingDetail = Boolean(detailKey) && detailResolvedKey !== detailKey;

  React.useEffect(() => {
    if (!detailKey || !activePlan) return;
    let active = true;

    (async () => {
      const [itemsRes, compsRes] = await Promise.all([
        fetchPlanExercises({
          orgId,
          planId: activePlan.id,
          tutorId: isAdmin ? null : dog.tutorId,
        }),
        fetchPlanCompletions({
          orgId,
          planId: activePlan.id,
          tutorId: isAdmin ? null : dog.tutorId,
        }),
      ]);

      if (!active) return;
      setItems(itemsRes);
      setCompletions(compsRes);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao carregar exercícios do plano."
        );
      })
      .finally(() => {
        if (active) setDetailResolvedKey(detailKey);
      });

    return () => {
      active = false;
    };
  }, [detailKey, orgId, activePlan, dog.tutorId, isAdmin]);

  const exercisesById = React.useMemo(() => {
    const map: Record<string, ExerciseRecord> = {};
    for (const e of exercises) map[e.id] = e;
    return map;
  }, [exercises]);

  if (loadingList) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {visiblePlans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlanId(plan.id)}
              className={cn(
                "px-3 h-9 rounded-full text-xs font-medium border transition-colors",
                activePlan?.id === plan.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-muted"
              )}
            >
              {plan.title}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Link
            href={isAdmin ? "/admin/exercicios" : "/tutor/exercicios"}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors"
          >
            <Dumbbell className="size-3.5 text-primary" />
            <span>Biblioteca de exercícios</span>
          </Link>
          {isAdmin && (
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOpen(true)}
              disabled={exercises.length === 0}
              className="h-9 rounded-xl text-xs"
            >
              <Plus className="size-3.5" />
              <span>Novo plano</span>
            </Button>
          )}
        </div>
      </div>

      {visiblePlans.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={`Nenhum plano de treinamento para ${dog.name}`}
          description={
            isAdmin
              ? exercises.length === 0
                ? "Adicione exercícios na biblioteca (ou carregue os 5 comandos base) antes de montar o plano."
                : "Crie o plano individual com frequência, metas de repetição e acompanhamento em tempo real."
              : "Assim que o adestrador publicar um plano de treinamento para este cão, você poderá acompanhar e registrar as práticas aqui."
          }
          actionLabel={
            isAdmin
              ? exercises.length > 0
                ? `Criar plano para ${dog.name}`
                : "Abrir Biblioteca"
              : "Explorar Exercícios"
          }
          actionHref={
            isAdmin
              ? exercises.length > 0
                ? undefined
                : "/admin/exercicios"
              : "/tutor/exercicios"
          }
          onAction={
            isAdmin && exercises.length > 0 ? () => setCreateOpen(true) : undefined
          }
        />
      ) : loadingDetail ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : activePlan ? (
        <PlanDetailPanel
          plan={activePlan}
          items={items}
          completions={completions}
          exercisesById={exercisesById}
          categoriesById={categoriesById}
          dogName={dog.name}
          tutorName={tutor?.name}
          isAdmin={isAdmin}
          orgId={orgId}
          actorUid={actorUid}
          actorRole={actorRole}
          onReload={reload}
        />
      ) : null}

      {isAdmin && tutor && (
        <TrainingPlanFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          orgId={orgId}
          actorUid={actorUid}
          tutors={[tutor]}
          dogs={[dog]}
          exercises={exercises}
          defaultTutorId={tutor.id}
          defaultDogId={dog.id}
          onSaved={(planId) => {
            setSelectedPlanId(planId);
            reload();
          }}
        />
      )}
    </div>
  );
}
