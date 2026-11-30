"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Star } from "lucide-react";
import { exerciseCompletionSchema } from "@/lib/validators/exercises";
import { recordExerciseCompletion } from "@/modules/exercises/exercises-service";
import type { PlanExerciseRecord } from "@/types/exercises";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface CompletionLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  actorRole: "owner" | "trainer" | "tutor";
  planExercise: PlanExerciseRecord | null;
  onSaved: () => void;
}

function CompletionLogBody({
  onOpenChange,
  orgId,
  actorUid,
  actorRole,
  planExercise,
  onSaved,
}: Omit<CompletionLogDialogProps, "open"> & { planExercise: PlanExerciseRecord }) {
  const [durationMinutes, setDurationMinutes] = React.useState("10");
  const [rating, setRating] = React.useState<number>(4);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = exerciseCompletionSchema.safeParse({
      durationMinutes,
      rating,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados da execução.");
      return;
    }

    setSaving(true);
    try {
      await recordExerciseCompletion({
        orgId,
        tutorId: planExercise.tutorId,
        dogId: planExercise.dogId,
        planId: planExercise.planId,
        planExerciseId: planExercise.id,
        exerciseId: planExercise.exerciseId,
        actorUid,
        actorRole,
        data: parsed.data,
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível registrar a execução."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Como o cão respondeu? (1 a 5)</Label>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((value) => {
            const active = rating === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                className={cn(
                  "h-11 rounded-xl border flex items-center justify-center gap-1 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                )}
              >
                <Star className={cn("size-3.5", active && "fill-current")} />
                <span>{value}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comp-duration" className="text-xs font-medium">
          Tempo praticado (minutos)
        </Label>
        <Input
          id="comp-duration"
          inputMode="numeric"
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(e.target.value)}
          placeholder="10"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comp-notes" className="text-xs font-medium">
          Observações desta prática
        </Label>
        <Textarea
          id="comp-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex.: Realizou bem em área tranquila; precisou de dois sinais com mais distrações..."
          rows={3}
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
        <Button type="submit" disabled={saving} className="h-10 rounded-xl">
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          <span>{saving ? "Registrando..." : "Confirmar execução"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CompletionLogDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  actorRole,
  planExercise,
  onSaved,
}: CompletionLogDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            Registrar execução prática
          </DialogTitle>
          <DialogDescription>
            {planExercise?.title || "Exercício do plano"} · Cada registro atualiza automaticamente o progresso real.
          </DialogDescription>
        </DialogHeader>
        {open && planExercise && (
          <CompletionLogBody
            key={planExercise.id}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            actorRole={actorRole}
            planExercise={planExercise}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
