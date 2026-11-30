"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toInputDateValue } from "@/lib/utils/formatters";
import { trainingPlanFormSchema } from "@/lib/validators/exercises";
import { createTrainingPlan } from "@/modules/exercises/exercises-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type { ExerciseRecord, TrainingPlanStatus } from "@/types/exercises";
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
import { Textarea } from "@/components/ui/textarea";

interface DraftPlanItem {
  key: string;
  exerciseId: string;
  title: string;
  targetReps: string;
  frequencyLabel: string;
  instructions: string;
}

interface TrainingPlanFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  tutors: TutorRecord[];
  dogs: DogRecord[];
  exercises: ExerciseRecord[];
  defaultTutorId?: string;
  defaultDogId?: string;
  onSaved: (planId: string) => void;
}

function TrainingPlanFormBody({
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  dogs,
  exercises,
  defaultTutorId,
  defaultDogId,
  onSaved,
}: Omit<TrainingPlanFormDialogProps, "open">) {
  const initialDog =
    (defaultDogId ? dogs.find((d) => d.id === defaultDogId) : undefined) ??
    (defaultTutorId
      ? dogs.find((d) => d.tutorId === defaultTutorId && d.status === "active") ??
        dogs.find((d) => d.tutorId === defaultTutorId)
      : undefined) ??
    dogs.find((d) => d.status === "active") ??
    dogs[0];

  const [tutorId, setTutorId] = React.useState(
    () => defaultTutorId ?? initialDog?.tutorId ?? tutors[0]?.id ?? ""
  );
  const [dogId, setDogId] = React.useState(() => initialDog?.id ?? "");
  const [title, setTitle] = React.useState("");
  const [goalSummary, setGoalSummary] = React.useState("");
  const [status, setStatus] = React.useState<TrainingPlanStatus>("active");
  const [startDate, setStartDate] = React.useState(() => toInputDateValue(new Date()));
  const [targetEndDate, setTargetEndDate] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const [pickerExerciseId, setPickerExerciseId] = React.useState(
    () => exercises[0]?.id ?? ""
  );
  const [items, setItems] = React.useState<DraftPlanItem[]>(() =>
    exercises[0]
      ? [
          {
            key: `item-${exercises[0].id}-0`,
            exerciseId: exercises[0].id,
            title: exercises[0].title,
            targetReps: "5",
            frequencyLabel: "2x ao dia",
            instructions: "",
          },
        ]
      : []
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const tutorDogs = React.useMemo(
    () => dogs.filter((d) => d.tutorId === tutorId),
    [dogs, tutorId]
  );

  const resolvedDogId = tutorDogs.some((d) => d.id === dogId)
    ? dogId
    : tutorDogs[0]?.id ?? "";

  function handleTutorChange(nextTutorId: string) {
    setTutorId(nextTutorId);
    const matchingDog =
      dogs.find((d) => d.tutorId === nextTutorId && d.status === "active") ??
      dogs.find((d) => d.tutorId === nextTutorId);
    setDogId(matchingDog?.id ?? "");
  }

  function handleAddExercise() {
    const ex = exercises.find((e) => e.id === pickerExerciseId);
    if (!ex) return;
    if (items.length >= 50) {
      setError("Limite máximo de 50 exercícios por plano.");
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        key: `item-${ex.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        exerciseId: ex.id,
        title: ex.title,
        targetReps: "5",
        frequencyLabel: "2x ao dia",
        instructions: "",
      },
    ]);
  }

  function moveItem(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = trainingPlanFormSchema.safeParse({
      tutorId,
      dogId: resolvedDogId,
      title,
      goalSummary,
      status,
      startDate,
      targetEndDate,
      notes,
      items: items.map((it) => ({
        exerciseId: it.exerciseId,
        title: it.title,
        instructions: it.instructions,
        targetReps: Math.min(100, Math.max(1, Number(it.targetReps) || 5)),
        frequencyLabel: it.frequencyLabel,
      })),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados do plano.");
      return;
    }

    setSaving(true);
    try {
      const planId = await createTrainingPlan({
        orgId,
        actorUid,
        data: parsed.data,
      });
      onSaved(planId);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível criar o plano."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedTutorName =
    tutors.find((t) => t.id === tutorId)?.name ?? "Selecione o tutor";
  const selectedDogName =
    tutorDogs.find((d) => d.id === resolvedDogId)?.name ??
    (tutorDogs.length === 0 ? "Tutor sem cães vinculados" : "Selecione o cão");
  const selectedPickerTitle =
    exercises.find((e) => e.id === pickerExerciseId)?.title ?? "Selecione um exercício";

  const statusLabels: Record<TrainingPlanStatus, string> = {
    active: "Ativo",
    draft: "Rascunho",
    paused: "Pausado",
    completed: "Concluído",
    archived: "Arquivado",
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="plan-tutor" className="text-xs">
            Tutor *
          </Label>
          <Select
            value={tutorId}
            onValueChange={(next) => {
              if (next) handleTutorChange(next);
            }}
          >
            <SelectTrigger id="plan-tutor" className="h-11 rounded-xl">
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

        <div className="space-y-1.5">
          <Label htmlFor="plan-dog" className="text-xs">
            Cão *
          </Label>
          <Select
            value={resolvedDogId}
            onValueChange={(next) => {
              if (next) setDogId(next);
            }}
          >
            <SelectTrigger id="plan-dog" className="h-11 rounded-xl">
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

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="plan-title" className="text-xs">
            Título e foco do plano *
          </Label>
          <Input
            id="plan-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Plano Fase 1 — Obediência Básica e Guia Frouxa"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="plan-goal" className="text-xs">
            Objetivo do treinamento
          </Label>
          <Textarea
            id="plan-goal"
            value={goalSummary}
            onChange={(e) => setGoalSummary(e.target.value)}
            placeholder="Descreva os resultados esperados neste período..."
            rows={2}
            className="rounded-xl resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="plan-status" className="text-xs">
            Status inicial
          </Label>
          <Select
            value={status}
            onValueChange={(next) => {
              if (
                next === "draft" ||
                next === "active" ||
                next === "paused" ||
                next === "completed" ||
                next === "archived"
              ) {
                setStatus(next);
              }
            }}
          >
            <SelectTrigger id="plan-status" className="h-11 rounded-xl">
              <SelectValue>{statusLabels[status]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Ativo (visível ao tutor)</SelectItem>
              <SelectItem value="draft">Rascunho</SelectItem>
              <SelectItem value="paused">Pausado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="plan-start" className="text-xs">
              Início
            </Label>
            <Input
              id="plan-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-end" className="text-xs">
              Meta final
            </Label>
            <Input
              id="plan-end"
              type="date"
              value={targetEndDate}
              onChange={(e) => setTargetEndDate(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Seleção e configuração de exercícios */}
      <div className="rounded-2xl border border-border bg-muted/25 p-4 space-y-4">
        <div className="space-y-2">
          <Label className="text-xs font-semibold">
            Exercícios do plano ({items.length})
          </Label>
          {exercises.length === 0 ? (
            <p className="text-xs text-destructive">
              Cadastre ao menos um exercício na Biblioteca de Exercícios primeiro.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <Select
                value={pickerExerciseId}
                onValueChange={(next) => {
                  if (next) setPickerExerciseId(next);
                }}
              >
                <SelectTrigger className="h-10 rounded-xl bg-background flex-1">
                  <SelectValue>{selectedPickerTitle}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {exercises.map((ex) => (
                    <SelectItem key={ex.id} value={ex.id}>
                      {ex.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={handleAddExercise}
                className="h-10 rounded-xl bg-background shrink-0"
              >
                <Plus className="size-4 text-primary" />
                <span>Adicionar</span>
              </Button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={item.key}
                className="rounded-xl border border-border bg-card p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <p className="text-sm font-semibold text-foreground truncate">
                      {item.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      className="size-8 rounded-lg"
                      aria-label="Mover acima"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === items.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      className="size-8 rounded-lg"
                      aria-label="Mover abaixo"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setItems((prev) => prev.filter((x) => x.key !== item.key))
                      }
                      className="size-8 rounded-lg text-destructive hover:text-destructive"
                      aria-label="Remover exercício"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">
                      Meta de sessões / repetições
                    </Label>
                    <Input
                      inputMode="numeric"
                      value={item.targetReps}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.key === item.key ? { ...x, targetReps: e.target.value } : x
                          )
                        )
                      }
                      className="h-9 rounded-lg text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">
                      Frequência orientada
                    </Label>
                    <Input
                      value={item.frequencyLabel}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.key === item.key
                              ? { ...x, frequencyLabel: e.target.value }
                              : x
                          )
                        )
                      }
                      placeholder="Ex.: 2x ao dia"
                      className="h-9 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">
                    Instruções específicas para este cão
                  </Label>
                  <Input
                    value={item.instructions}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.key === item.key
                            ? { ...x, instructions: e.target.value }
                            : x
                        )
                      )
                    }
                    placeholder="Adaptações de guia, petiscos ou ambiente..."
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="plan-notes" className="text-xs">
          Observações gerais para o tutor
        </Label>
        <Textarea
          id="plan-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Recomendações adicionais de rotina, descanso ou manejo..."
          rows={2}
          className="rounded-xl"
        />
      </div>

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
          disabled={saving || !resolvedDogId || items.length === 0}
          className="h-10 rounded-xl"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>{saving ? "Salvando plano..." : "Criar plano de treinamento"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TrainingPlanFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  dogs,
  exercises,
  defaultTutorId,
  defaultDogId,
  onSaved,
}: TrainingPlanFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Novo Plano de Treinamento
          </DialogTitle>
          <DialogDescription>
            Monte o roteiro personalizado com objetivos, período, frequência e exercícios da biblioteca.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <TrainingPlanFormBody
            key={`${defaultTutorId ?? ""}-${defaultDogId ?? ""}-${tutors.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            tutors={tutors}
            dogs={dogs}
            exercises={exercises}
            defaultTutorId={defaultTutorId}
            defaultDogId={defaultDogId}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
