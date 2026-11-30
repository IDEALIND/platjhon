"use client";

import * as React from "react";
import { AlertCircle, FileVideo, Image as ImageIcon, Loader2 } from "lucide-react";
import {
  exerciseFormSchema,
  validateExerciseMediaFile,
} from "@/lib/validators/exercises";
import { saveExercise } from "@/modules/exercises/exercises-service";
import type {
  ExerciseCategoryRecord,
  ExerciseDifficulty,
  ExerciseRecord,
} from "@/types/exercises";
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

interface ExerciseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  categories: ExerciseCategoryRecord[];
  exercise?: ExerciseRecord | null;
  onSaved: () => void;
}

const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

function ExerciseFormBody({
  onOpenChange,
  orgId,
  actorUid,
  categories,
  exercise,
  onSaved,
}: Omit<ExerciseFormDialogProps, "open">) {
  const activeCategories = categories.filter(
    (c) => c.isActive || c.id === exercise?.categoryId
  );

  const [categoryId, setCategoryId] = React.useState(
    () => exercise?.categoryId ?? activeCategories[0]?.id ?? ""
  );
  const [title, setTitle] = React.useState(() => exercise?.title ?? "");
  const [difficulty, setDifficulty] = React.useState<ExerciseDifficulty>(
    () => exercise?.difficulty ?? "beginner"
  );
  const [durationMinutes, setDurationMinutes] = React.useState(() =>
    exercise?.durationMinutes ? String(exercise.durationMinutes) : "10"
  );
  const [summary, setSummary] = React.useState(() => exercise?.summary ?? "");
  const [stepsText, setStepsText] = React.useState(
    () => exercise?.steps?.join("\n") ?? ""
  );
  const [instructions, setInstructions] = React.useState(
    () => exercise?.instructions ?? ""
  );
  const [tagsText, setTagsText] = React.useState(
    () => exercise?.tags?.join(", ") ?? ""
  );

  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [videoFile, setVideoFile] = React.useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedCategoryName =
    activeCategories.find((c) => c.id === categoryId)?.name ??
    "Selecione a categoria";

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
    kind: "image" | "video"
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    const validationErr = validateExerciseMediaFile(file, kind);
    if (validationErr) {
      setError(validationErr);
      event.target.value = "";
      return;
    }
    setError(null);
    if (kind === "image") setImageFile(file);
    else setVideoFile(file);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = exerciseFormSchema.safeParse({
      categoryId,
      title,
      summary,
      instructions,
      difficulty,
      durationMinutes,
      stepsText,
      tagsText,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos do exercício.");
      return;
    }

    setSaving(true);
    setUploadStatus(null);
    try {
      await saveExercise({
        orgId,
        actorUid,
        existing: exercise,
        data: parsed.data,
        imageFile,
        videoFile,
        onUploadProgress: setUploadStatus,
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar o exercício."
      );
    } finally {
      setSaving(false);
      setUploadStatus(null);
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ex-title" className="text-xs">
            Nome do exercício / comando *
          </Label>
          <Input
            id="ex-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Comando Senta com Distração Leve"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ex-category" className="text-xs">
            Categoria *
          </Label>
          <Select
            value={categoryId}
            onValueChange={(next) => {
              if (next) setCategoryId(next);
            }}
          >
            <SelectTrigger id="ex-category" className="h-11 rounded-xl">
              <SelectValue>{selectedCategoryName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {activeCategories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ex-difficulty" className="text-xs">
              Dificuldade
            </Label>
            <Select
              value={difficulty}
              onValueChange={(next) => {
                if (
                  next === "beginner" ||
                  next === "intermediate" ||
                  next === "advanced"
                ) {
                  setDifficulty(next);
                }
              }}
            >
              <SelectTrigger id="ex-difficulty" className="h-11 rounded-xl">
                <SelectValue>{DIFFICULTY_LABELS[difficulty]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Iniciante</SelectItem>
                <SelectItem value="intermediate">Intermediário</SelectItem>
                <SelectItem value="advanced">Avançado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ex-duration" className="text-xs">
              Duração (min)
            </Label>
            <Input
              id="ex-duration"
              inputMode="numeric"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="10"
              className="h-11 rounded-xl"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ex-summary" className="text-xs">
          Descrição e objetivo
        </Label>
        <Textarea
          id="ex-summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Explique o objetivo comportamental e quando usar este exercício..."
          rows={2}
          className="rounded-xl resize-none"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ex-steps" className="text-xs">
          Passo a passo (um passo por linha, até 15)
        </Label>
        <Textarea
          id="ex-steps"
          value={stepsText}
          onChange={(e) => setStepsText(e.target.value)}
          placeholder={"1. Peça atenção segurando o petisco próximo ao focinho\n2. Faça o sinal gestual claro\n3. Marque e recompense imediatamente"}
          rows={4}
          className="rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ex-instructions" className="text-xs">
          Orientações, frequência sugerida e cuidados
        </Label>
        <Textarea
          id="ex-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Detalhe frequência recomendada, repetições base, cuidados com postura ou ambiente..."
          rows={3}
          className="rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ex-tags" className="text-xs">
          Frequência / tags (separadas por vírgula)
        </Label>
        <Input
          id="ex-tags"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="2x ao dia, 5 repetições, Reforço positivo"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-border bg-muted/25 p-3.5">
        <div className="space-y-1.5">
          <Label htmlFor="ex-image" className="text-xs flex items-center gap-1.5">
            <ImageIcon className="size-3.5 text-primary" />
            <span>Imagem ilustrativa (até 15 MB)</span>
          </Label>
          <Input
            id="ex-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileChange(e, "image")}
            className="h-10 rounded-xl bg-background text-xs cursor-pointer"
          />
          {imageFile ? (
            <p className="text-[11px] text-primary truncate">Nova: {imageFile.name}</p>
          ) : exercise?.imageUrl ? (
            <p className="text-[11px] text-muted-foreground">Imagem atual preservada</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ex-video" className="text-xs flex items-center gap-1.5">
            <FileVideo className="size-3.5 text-primary" />
            <span>Vídeo demonstrativo (MP4/MOV/WebM)</span>
          </Label>
          <Input
            id="ex-video"
            type="file"
            accept="video/mp4,video/quicktime,video/webm"
            onChange={(e) => handleFileChange(e, "video")}
            className="h-10 rounded-xl bg-background text-xs cursor-pointer"
          />
          {videoFile ? (
            <p className="text-[11px] text-primary truncate">Novo: {videoFile.name}</p>
          ) : exercise?.videoUrl ? (
            <p className="text-[11px] text-muted-foreground">Vídeo atual preservado</p>
          ) : null}
        </div>
      </div>

      {uploadStatus && (
        <p className="text-xs font-medium text-primary flex items-center gap-2">
          <Loader2 className="size-3.5 animate-spin" />
          <span>{uploadStatus}</span>
        </p>
      )}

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
        <Button type="submit" disabled={saving || activeCategories.length === 0} className="h-10 rounded-xl">
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>{saving ? "Salvando..." : exercise ? "Salvar alterações" : "Criar exercício"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ExerciseFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  categories,
  exercise,
  onSaved,
}: ExerciseFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {exercise ? `Editar · ${exercise.title}` : "Novo Exercício na Biblioteca"}
          </DialogTitle>
          <DialogDescription>
            Cadastre orientações técnicas, passo a passo, imagem ilustrativa e vídeo demonstrativo.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ExerciseFormBody
            key={exercise?.id ?? "new-exercise"}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            categories={categories}
            exercise={exercise}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
