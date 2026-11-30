"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { toInputDateValue } from "@/lib/utils/formatters";
import { taskAssignmentFormSchema } from "@/lib/validators/tasks-services";
import { assignTaskToDogs } from "@/modules/tasks/tasks-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type { TaskRecurrence, TaskTemplateRecord } from "@/types/tasks-services";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  once: "Única",
  daily: "Diária",
  weekly: "Semanal",
  custom: "Personalizada",
};

interface TaskAssignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  tutors: TutorRecord[];
  dogs: DogRecord[];
  templates: TaskTemplateRecord[];
  defaultTutorId?: string;
  defaultDogId?: string;
  onCreated: () => void;
}

function TaskAssignBody({
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  dogs,
  templates,
  defaultTutorId,
  defaultDogId,
  onCreated,
}: Omit<TaskAssignDialogProps, "open">) {
  const initialDog = defaultDogId
    ? dogs.find((d) => d.id === defaultDogId)
    : dogs.find((d) => d.status === "active") ?? dogs[0];

  const [tutorId, setTutorId] = React.useState(
    () => defaultTutorId ?? initialDog?.tutorId ?? tutors[0]?.id ?? ""
  );
  const [selectedDogIds, setSelectedDogIds] = React.useState<string[]>(() =>
    defaultDogId
      ? [defaultDogId]
      : initialDog && (!defaultTutorId || initialDog.tutorId === defaultTutorId)
      ? [initialDog.id]
      : []
  );
  const [templateId, setTemplateId] = React.useState<string>("custom");
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("Rotina");
  const [instructions, setInstructions] = React.useState("");
  const [recurrence, setRecurrence] = React.useState<TaskRecurrence>("once");
  const [requiresProof, setRequiresProof] = React.useState(true);
  const [estimatedMinutes, setEstimatedMinutes] = React.useState("10");
  const [dueDate, setDueDate] = React.useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 3);
    return toInputDateValue(dt);
  });
  const [saveAsTemplate, setSaveAsTemplate] = React.useState(false);

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const tutorDogs = React.useMemo(
    () => dogs.filter((d) => d.tutorId === tutorId && d.status !== "archived"),
    [dogs, tutorId]
  );

  function handleTutorChange(nextTutorId: string) {
    setTutorId(nextTutorId);
    const matching = dogs.filter(
      (d) => d.tutorId === nextTutorId && d.status !== "archived"
    );
    setSelectedDogIds(matching[0] ? [matching[0].id] : []);
  }

  function handleTemplateChange(nextId: string) {
    setTemplateId(nextId);
    const tpl = templates.find((t) => t.id === nextId);
    if (!tpl) return;
    setTitle(tpl.title);
    setCategory(tpl.category ?? "Rotina");
    setInstructions(tpl.instructions ?? tpl.description ?? "");
    setRecurrence(tpl.recurrence ?? "once");
    setRequiresProof(tpl.requiresProof ?? true);
    setEstimatedMinutes(tpl.estimatedMinutes ? String(tpl.estimatedMinutes) : "10");
    setSaveAsTemplate(false);
  }

  function toggleDog(id: string) {
    setSelectedDogIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = taskAssignmentFormSchema.safeParse({
      tutorId,
      dogIds: selectedDogIds,
      taskId: templateId !== "custom" ? templateId : "",
      title,
      category,
      instructions,
      recurrence,
      requiresProof,
      estimatedMinutes,
      dueDate,
      saveAsTemplate: templateId === "custom" ? saveAsTemplate : false,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos da tarefa.");
      return;
    }

    setSaving(true);
    try {
      await assignTaskToDogs({
        orgId,
        actorUid,
        data: parsed.data,
      });
      onCreated();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível designar a tarefa."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedTutorName =
    tutors.find((t) => t.id === tutorId)?.name ?? "Selecione o tutor";
  const selectedTemplateName =
    templateId === "custom"
      ? "Criar tarefa personalizada"
      : templates.find((t) => t.id === templateId)?.title ?? "Modelo";

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {templates.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="task-tpl" className="text-xs">
            Reutilizar modelo salvo (opcional)
          </Label>
          <Select
            value={templateId}
            onValueChange={(next) => {
              if (next) handleTemplateChange(next);
            }}
          >
            <SelectTrigger id="task-tpl" className="h-10 rounded-xl">
              <SelectValue>{selectedTemplateName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="custom">Criar tarefa personalizada</SelectItem>
              {templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="task-tutor" className="text-xs">
            Tutor *
          </Label>
          <Select
            value={tutorId}
            onValueChange={(next) => {
              if (next) handleTutorChange(next);
            }}
          >
            <SelectTrigger id="task-tutor" className="h-11 rounded-xl">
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
          <Label htmlFor="task-due" className="text-xs">
            Prazo limite *
          </Label>
          <Input
            id="task-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      {/* Seleção múltipla de cães */}
      <div className="space-y-2 rounded-2xl border border-border bg-muted/25 p-3.5">
        <Label className="text-xs font-medium">
          Cães vinculados ({selectedDogIds.length} selecionado(s)) *
        </Label>
        {tutorDogs.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Este tutor não possui cães ativos vinculados.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tutorDogs.map((d) => {
              const checked = selectedDogIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDog(d.id)}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
                    checked
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-foreground border-border hover:bg-muted"
                  )}
                >
                  {checked && <Check className="size-3.5" />}
                  <span>{d.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-title" className="text-xs">
          Título da tarefa *
        </Label>
        <Input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Treinar 10 min de guia frouxa na garagem"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="task-rec" className="text-xs">
            Frequência
          </Label>
          <Select
            value={recurrence}
            onValueChange={(next) => {
              if (
                next === "once" ||
                next === "daily" ||
                next === "weekly" ||
                next === "custom"
              ) {
                setRecurrence(next);
              }
            }}
          >
            <SelectTrigger id="task-rec" className="h-10 rounded-xl">
              <SelectValue>{RECURRENCE_LABELS[recurrence]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="once">Única</SelectItem>
              <SelectItem value="daily">Diária</SelectItem>
              <SelectItem value="weekly">Semanal</SelectItem>
              <SelectItem value="custom">Personalizada</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-min" className="text-xs">
            Duração (min)
          </Label>
          <Input
            id="task-min"
            inputMode="numeric"
            value={estimatedMinutes}
            onChange={(e) => setEstimatedMinutes(e.target.value)}
            className="h-10 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 col-span-2 sm:col-span-1">
          <Label htmlFor="task-cat" className="text-xs">
            Categoria
          </Label>
          <Input
            id="task-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-inst" className="text-xs">
          Orientações detalhadas ao tutor
        </Label>
        <Textarea
          id="task-inst"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Explique passo a passo o que observar, quando recompensar e o que filmar/fotografar..."
          rows={3}
          className="rounded-xl"
        />
      </div>

      <div className="space-y-2.5 rounded-2xl border border-border bg-muted/25 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-medium text-foreground">Exigir foto ou vídeo de comprovação</p>
            <p className="text-[11px] text-muted-foreground">
              Destaca o envio de mídia antes de concluir a tarefa.
            </p>
          </div>
          <Switch checked={requiresProof} onCheckedChange={setRequiresProof} />
        </div>

        {templateId === "custom" && (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
            <div>
              <p className="font-medium text-foreground">Salvar como modelo reutilizável</p>
              <p className="text-[11px] text-muted-foreground">
                Fica disponível para atribuir rapidamente a outros cães.
              </p>
            </div>
            <Switch checked={saveAsTemplate} onCheckedChange={setSaveAsTemplate} />
          </div>
        )}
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
          disabled={saving || selectedDogIds.length === 0}
          className="h-10 rounded-xl"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>{saving ? "Designando..." : "Designar tarefa"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskAssignDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  dogs,
  templates,
  defaultTutorId,
  defaultDogId,
  onCreated,
}: TaskAssignDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Designar Tarefa
          </DialogTitle>
          <DialogDescription>
            Defina prazo, frequência, orientações e selecione um ou mais cães do tutor.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <TaskAssignBody
            key={`${defaultTutorId ?? ""}-${defaultDogId ?? ""}-${tutors.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            tutors={tutors}
            dogs={dogs}
            templates={templates}
            defaultTutorId={defaultTutorId}
            defaultDogId={defaultDogId}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
