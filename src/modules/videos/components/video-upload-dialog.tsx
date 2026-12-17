"use client";

import * as React from "react";
import { AlertCircle, Camera, FileVideo, Loader2, Upload } from "lucide-react";
import {
  validateVideoDurationLimit,
  validateVideoSubmissionFile,
  videoSubmissionFormSchema,
} from "@/lib/validators/videos-notifications";
import { createVideoSubmission } from "@/modules/videos/videos-service";
import type { DogRecord } from "@/types/crm";
import type { ExerciseRecord } from "@/types/exercises";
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

interface VideoUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  isStaffActor: boolean;
  fixedTutorId?: string;
  dogs: DogRecord[];
  defaultDogId?: string;
  exercises?: ExerciseRecord[];
  onUploaded: () => void;
}

function VideoUploadBody({
  onOpenChange,
  orgId,
  actorUid,
  isStaffActor,
  fixedTutorId,
  dogs,
  defaultDogId,
  exercises = [],
  onUploaded,
}: Omit<VideoUploadDialogProps, "open">) {
  const activeDogs = dogs.filter((d) => d.status !== "archived");
  const initialDog =
    (defaultDogId ? activeDogs.find((d) => d.id === defaultDogId) : undefined) ??
    activeDogs[0];

  const [dogId, setDogId] = React.useState(() => initialDog?.id ?? "");
  const [exerciseId, setExerciseId] = React.useState("none");
  const [title, setTitle] = React.useState("");
  const [tutorNotes, setTutorNotes] = React.useState("");
  const [videoFile, setVideoFile] = React.useState<File | null>(null);
  const [progressPct, setProgressPct] = React.useState<number | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedDog = activeDogs.find((d) => d.id === dogId) ?? activeDogs[0];

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const inputEl = event.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    const err = validateVideoSubmissionFile(file);
    if (err) {
      setError(err);
      setVideoFile(null);
      inputEl.value = "";
      return;
    }
    const durationErr = await validateVideoDurationLimit(file, 60);
    if (durationErr) {
      setError(durationErr);
      setVideoFile(null);
      inputEl.value = "";
      return;
    }
    setError(null);
    setVideoFile(file);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedDog) {
      setError("Selecione o cão.");
      return;
    }
    if (!videoFile) {
      setError("Escolha um vídeo pela câmera ou galeria (até 60 segundos, MP4, MOV ou WebM).");
      return;
    }

    const parsed = videoSubmissionFormSchema.safeParse({
      tutorId: fixedTutorId ?? selectedDog.tutorId,
      dogId: selectedDog.id,
      exerciseId: exerciseId !== "none" ? exerciseId : "",
      title,
      tutorNotes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados do vídeo.");
      return;
    }

    setSaving(true);
    setProgressPct(0);
    try {
      await createVideoSubmission({
        orgId,
        actorUid,
        isStaffActor,
        data: parsed.data,
        file: videoFile,
        onProgress: setProgressPct,
      });
      onUploaded();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao enviar vídeo privado."
      );
    } finally {
      setSaving(false);
      setProgressPct(null);
    }
  }

  const selectedDogName = selectedDog?.name ?? "Selecione o cão";
  const selectedExTitle =
    exerciseId === "none"
      ? "Sem vínculo específico"
      : exercises.find((e) => e.id === exerciseId)?.title ?? "Exercício";

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Cão *</Label>
          <Select
            value={selectedDog?.id ?? ""}
            onValueChange={(next) => {
              if (next) setDogId(next);
            }}
          >
            <SelectTrigger className="h-11 rounded-xl">
              <SelectValue>{selectedDogName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {activeDogs.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {exercises.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-xs">Exercício relacionado (opcional)</Label>
            <Select
              value={exerciseId}
              onValueChange={(next) => {
                if (next) setExerciseId(next);
              }}
            >
              <SelectTrigger className="h-11 rounded-xl">
                <SelectValue>{selectedExTitle}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem vínculo específico</SelectItem>
                {exercises.map((ex) => (
                  <SelectItem key={ex.id} value={ex.id}>
                    {ex.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vid-title" className="text-xs">
          Título do treino ou situação *
        </Label>
        <Input
          id="vid-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Treino de Senta e Fica na sala"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vid-file" className="text-xs flex items-center gap-1.5">
          <Camera className="size-3.5 text-primary" />
          <span>Vídeo privado pela câmera ou galeria (até 60 segundos) *</span>
        </Label>
        <Input
          id="vid-file"
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          onChange={handleFileChange}
          className="h-11 rounded-xl text-xs cursor-pointer"
        />
        {videoFile && (
          <p className="text-[11px] text-primary flex items-center gap-1.5 truncate">
            <FileVideo className="size-3.5 shrink-0" />
            <span className="truncate">{videoFile.name}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vid-notes" className="text-xs">
          Observações para o adestrador
        </Label>
        <Textarea
          id="vid-notes"
          value={tutorNotes}
          onChange={(e) => setTutorNotes(e.target.value)}
          placeholder="Descreva o contexto, horário ou dúvida específica sobre este trecho..."
          rows={3}
          className="rounded-xl"
        />
      </div>

      {progressPct !== null && (
        <p className="text-xs font-medium text-primary flex items-center gap-2">
          <Loader2 className="size-3.5 animate-spin" />
          <span>Enviando vídeo privado ({progressPct}%)...</span>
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
        <Button type="submit" disabled={saving || !selectedDog} className="h-10 rounded-xl">
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Upload className="size-4" />
          )}
          <span>{saving ? "Enviando..." : "Enviar vídeo para análise"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function VideoUploadDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  isStaffActor,
  fixedTutorId,
  dogs,
  defaultDogId,
  exercises,
  onUploaded,
}: VideoUploadDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Enviar Vídeo Privado de Treino
          </DialogTitle>
          <DialogDescription>
            Armazenamento privado exclusivo entre você e seu adestrador na JHON DOG TRAINER.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <VideoUploadBody
            key={`${defaultDogId ?? ""}-${dogs.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            isStaffActor={isStaffActor}
            fixedTutorId={fixedTutorId}
            dogs={dogs}
            defaultDogId={defaultDogId}
            exercises={exercises}
            onUploaded={onUploaded}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
