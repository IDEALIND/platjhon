"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  History,
  Play,
  Star,
} from "lucide-react";
import { formatDateRecife } from "@/lib/utils/formatters";
import { CompletionLogDialog } from "@/modules/exercises/components/completion-log-dialog";
import { ExerciseDetailDialog } from "@/modules/exercises/components/exercise-detail-dialog";
import { updatePlanExerciseStatusByStaff } from "@/modules/exercises/exercises-service";
import type {
  ExerciseCompletionRecord,
  ExerciseRecord,
  PlanExerciseRecord,
  PlanExerciseStatus,
  TrainingPlanRecord,
  TrainingPlanStatus,
} from "@/types/exercises";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "cn";

const PLAN_STATUS_LABELS: Record<TrainingPlanStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  paused: "Pausado",
  completed: "Concluído",
  archived: "Arquivado",
};

const ITEM_STATUS_LABELS: Record<PlanExerciseStatus, string> = {
  pending: "Pendente",
  in_progress: "Em prática",
  mastered: "Dominado",
  archived: "Arquivado",
};

interface PlanDetailPanelProps {
  plan: TrainingPlanRecord;
  items: PlanExerciseRecord[];
  completions: ExerciseCompletionRecord[];
  exercisesById: Record<string, ExerciseRecord>;
  categoriesById?: Record<string, string>;
  dogName?: string;
  tutorName?: string;
  isAdmin: boolean;
  orgId: string;
  actorUid: string;
  actorRole: "owner" | "trainer" | "tutor";
  onReload: () => void;
}

export function PlanDetailPanel({
  plan,
  items,
  completions,
  exercisesById,
  categoriesById = {},
  dogName,
  tutorName,
  isAdmin,
  orgId,
  actorUid,
  actorRole,
  onReload,
}: PlanDetailPanelProps) {
  const [loggingItem, setLoggingItem] = React.useState<PlanExerciseRecord | null>(null);
  const [previewExercise, setPreviewExercise] = React.useState<ExerciseRecord | null>(
    null
  );
  const [updatingItemId, setUpdatingItemId] = React.useState<string | null>(null);

  const completionsByItem = React.useMemo(() => {
    const map: Record<string, ExerciseCompletionRecord[]> = {};
    for (const c of completions) {
      if (!map[c.planExerciseId]) map[c.planExerciseId] = [];
      map[c.planExerciseId].push(c);
    }
    return map;
  }, [completions]);

  const activeItems = React.useMemo(
    () => items.filter((it) => it.status !== "archived"),
    [items]
  );

  // Cálculo real de progresso combinando execuções reais + status definido pelo adestrador
  let completedExercises = 0;
  let ratioSum = 0;
  for (const item of activeItems) {
    const recordedCount = Math.max(
      item.completedReps ?? 0,
      completionsByItem[item.id]?.length ?? 0
    );
    const targetReps =
      item.targetReps && item.targetReps >= 1 ? item.targetReps : 1;
    const isMastered = item.status === "mastered" || recordedCount >= targetReps;
    if (isMastered) completedExercises += 1;
    ratioSum += isMastered ? 1 : Math.min(1, recordedCount / targetReps);
  }

  const realProgressPercent =
    activeItems.length === 0
      ? 0
      : Math.min(100, Math.round((ratioSum / activeItems.length) * 100));

  async function handleStatusChange(
    item: PlanExerciseRecord,
    nextStatus: PlanExerciseStatus
  ) {
    setUpdatingItemId(item.id);
    try {
      await updatePlanExerciseStatusByStaff({
        orgId,
        planId: plan.id,
        planExerciseId: item.id,
        status: nextStatus,
      });
      onReload();
    } finally {
      setUpdatingItemId(null);
    }
  }

  const itemsTitleById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const it of items) {
      map[it.id] = it.title || exercisesById[it.exerciseId]?.title || "Exercício";
    }
    return map;
  }, [items, exercisesById]);

  return (
    <div className="space-y-5">
      {/* Cabeçalho e barra real de progresso */}
      <section className="card-surface rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                className={cn(
                  "rounded-full text-[11px]",
                  plan.status === "active"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                {PLAN_STATUS_LABELS[plan.status]}
              </Badge>
              {dogName && (
                <Link
                  href={isAdmin ? `/admin/caes/${plan.dogId}` : `/tutor/caes/${plan.dogId}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Cão: {dogName}
                </Link>
              )}
              {tutorName && isAdmin && (
                <Link
                  href={`/admin/clientes/${plan.tutorId}`}
                  className="text-xs text-muted-foreground hover:underline"
                >
                  · Tutor: {tutorName}
                </Link>
              )}
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-semibold text-foreground">
              {plan.title}
            </h3>
            {plan.goalSummary && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {plan.goalSummary}
              </p>
            )}
          </div>

          <div className="text-right shrink-0">
            <p className="font-heading text-2xl font-semibold text-primary tabular-nums">
              {realProgressPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              {completedExercises} de {activeItems.length} concluídos
            </p>
          </div>
        </div>

        {/* Barra visual */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${realProgressPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3 text-sage" />
              <span>
                Período: {formatDateRecife(plan.startDate)}
                {plan.targetEndDate ? ` até ${formatDateRecife(plan.targetEndDate)}` : ""}
              </span>
            </span>
            <span>{completions.length} execução(ões) registrada(s)</span>
          </div>
        </div>

        {plan.notes && (
          <div className="rounded-xl bg-muted/35 p-3 text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Observações:</strong> {plan.notes}
          </div>
        )}
      </section>

      {/* Exercícios do plano */}
      <section className="space-y-3">
        <h4 className="font-heading text-base font-semibold text-foreground">
          Roteiro de exercícios ({activeItems.length})
        </h4>

        <div className="space-y-3">
          {items.map((item, idx) => {
            const catalogEx = exercisesById[item.exerciseId];
            const itemLogs = completionsByItem[item.id] ?? [];
            const recordedCount = Math.max(
              item.completedReps ?? 0,
              itemLogs.length
            );
            const targetReps =
              item.targetReps && item.targetReps >= 1 ? item.targetReps : 1;
            const isMastered =
              item.status === "mastered" || recordedCount >= targetReps;
            const pct = isMastered
              ? 100
              : Math.min(100, Math.round((recordedCount / targetReps) * 100));

            const effectiveStatus: PlanExerciseStatus =
              item.status === "archived"
                ? "archived"
                : isMastered
                ? "mastered"
                : recordedCount > 0
                ? "in_progress"
                : item.status;

            return (
              <article
                key={item.id}
                className={cn(
                  "card-surface rounded-2xl p-4 space-y-3",
                  item.status === "archived" && "opacity-65"
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="size-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <p className="font-heading text-base font-semibold text-foreground">
                        {item.title || catalogEx?.title || "Exercício"}
                      </p>
                      <Badge
                        variant={effectiveStatus === "mastered" ? "default" : "outline"}
                        className="rounded-full text-[10px]"
                      >
                        {ITEM_STATUS_LABELS[effectiveStatus]}
                      </Badge>
                      {item.frequencyLabel && (
                        <Badge variant="secondary" className="rounded-full text-[10px]">
                          {item.frequencyLabel}
                        </Badge>
                      )}
                    </div>

                    {item.instructions && (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {item.instructions}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {catalogEx && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewExercise(catalogEx)}
                        className="h-10 rounded-xl text-xs"
                      >
                        <Play className="size-3.5 text-primary" />
                        <span>Ver demonstração</span>
                      </Button>
                    )}

                    {item.status !== "archived" && plan.status !== "archived" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setLoggingItem(item)}
                        className="h-10 rounded-xl text-xs"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>Registrar execução</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Progresso da meta do exercício */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      Execuções reais:{" "}
                      <strong className="text-foreground tabular-nums">
                        {recordedCount} / {targetReps}
                      </strong>
                    </span>
                    <span className="tabular-nums font-medium text-primary">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        isMastered ? "bg-primary" : "bg-sage"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/60">
                    <span className="text-[11px] text-muted-foreground">
                      Status no plano:
                    </span>
                    <Select
                      value={item.status}
                      disabled={updatingItemId === item.id}
                      onValueChange={(next) => {
                        if (
                          next === "pending" ||
                          next === "in_progress" ||
                          next === "mastered" ||
                          next === "archived"
                        ) {
                          void handleStatusChange(item, next);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-36 rounded-lg text-xs">
                        <SelectValue>{ITEM_STATUS_LABELS[item.status]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pendente</SelectItem>
                        <SelectItem value="in_progress">Em prática</SelectItem>
                        <SelectItem value="mastered">Dominado</SelectItem>
                        <SelectItem value="archived">Arquivado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Histórico real de execuções */}
      <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-heading text-base font-semibold text-foreground flex items-center gap-2">
            <History className="size-4 text-primary" />
            <span>Histórico real de execuções ({completions.length})</span>
          </h4>
        </div>

        {completions.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2 flex items-center gap-2">
            <ClipboardCheck className="size-4 text-sage" />
            <span>
              Nenhuma execução prática registrada ainda. Utilize “Registrar execução” ao concluir cada treino.
            </span>
          </p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {completions.map((comp) => (
              <div
                key={comp.id}
                className="rounded-xl border border-border/80 bg-background/60 p-3 space-y-1 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {itemsTitleById[comp.planExerciseId] ?? "Exercício"}
                    </span>
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      {comp.recordedByRole === "tutor" ? "Tutor" : "Adestrador"}
                    </Badge>
                    {comp.rating != null && (
                      <span className="inline-flex items-center gap-0.5 text-primary font-medium">
                        <Star className="size-3 fill-current" />
                        <span>{comp.rating}/5</span>
                      </span>
                    )}
                    {comp.durationMinutes != null && (
                      <span className="text-muted-foreground">
                        {comp.durationMinutes} min
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateRecife(comp.completedAt)}
                  </span>
                </div>
                {comp.notes && (
                  <p className="text-muted-foreground leading-relaxed">{comp.notes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <CompletionLogDialog
        open={Boolean(loggingItem)}
        onOpenChange={(next) => {
          if (!next) setLoggingItem(null);
        }}
        orgId={orgId}
        actorUid={actorUid}
        actorRole={actorRole}
        planExercise={loggingItem}
        onSaved={onReload}
      />

      <ExerciseDetailDialog
        exercise={previewExercise}
        categoryName={
          previewExercise ? categoriesById[previewExercise.categoryId] : undefined
        }
        open={Boolean(previewExercise)}
        onOpenChange={(next) => {
          if (!next) setPreviewExercise(null);
        }}
      />
    </div>
  );
}
