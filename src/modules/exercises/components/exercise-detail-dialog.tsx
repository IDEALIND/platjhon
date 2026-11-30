"use client";

import * as React from "react";
import { CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import type { ExerciseDifficulty, ExerciseRecord } from "@/types/exercises";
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

const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

interface ExerciseDetailDialogProps {
  exercise: ExerciseRecord | null;
  categoryName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExerciseDetailDialog({
  exercise,
  categoryName,
  open,
  onOpenChange,
}: ExerciseDetailDialogProps) {
  if (!exercise) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {categoryName && (
              <Badge variant="secondary" className="rounded-full text-[11px]">
                {categoryName}
              </Badge>
            )}
            {exercise.difficulty && (
              <Badge variant="outline" className="rounded-full text-[11px]">
                {DIFFICULTY_LABELS[exercise.difficulty]}
              </Badge>
            )}
            {exercise.durationMinutes && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3.5 text-sage" />
                <span>{exercise.durationMinutes} min</span>
              </span>
            )}
          </div>
          <DialogTitle className="font-heading text-xl text-foreground">
            {exercise.title}
          </DialogTitle>
          {exercise.summary && (
            <DialogDescription className="text-sm leading-relaxed">
              {exercise.summary}
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-5">
          {exercise.videoUrl ? (
            <div className="rounded-2xl overflow-hidden border border-border bg-black">
              <video
                key={exercise.videoUrl}
                controls
                playsInline
                preload="metadata"
                poster={exercise.imageUrl ?? undefined}
                src={exercise.videoUrl}
                className="w-full max-h-80 object-contain"
              />
            </div>
          ) : exercise.imageUrl ? (
            <div className="rounded-2xl overflow-hidden border border-border bg-muted/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={exercise.imageUrl}
                alt={exercise.title}
                className="w-full max-h-72 object-cover"
              />
            </div>
          ) : null}

          {exercise.tags && exercise.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {exercise.tags.map((tag) => (
                <Badge
                  key={tag}
                  className="rounded-full bg-sage-soft text-primary border border-primary/20 text-xs"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {exercise.steps && exercise.steps.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Passo a passo de execução
              </p>
              <ol className="space-y-2">
                {exercise.steps.map((step, index) => (
                  <li key={`${exercise.id}-step-${index}`} className="flex items-start gap-2.5 text-xs leading-relaxed">
                    <span className="size-5 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0 mt-0.5 text-[11px]">
                      {index + 1}
                    </span>
                    <span className="text-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {exercise.instructions && (
            <div className="rounded-2xl border border-primary/20 bg-sage-soft/35 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <ShieldAlert className="size-4" />
                <span>Orientações, frequência e cuidados</span>
              </div>
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                {exercise.instructions}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-10 rounded-xl w-full sm:w-auto"
          >
            <CheckCircle2 className="size-4" />
            <span>Entendido</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
