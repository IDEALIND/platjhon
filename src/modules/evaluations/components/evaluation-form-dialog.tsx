"use client";

import * as React from "react";
import {
  AlertCircle,
  Camera,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { toInputDateValue } from "@/lib/utils/formatters";
import {
  evaluationFormSchema,
  validateEvaluationAttachmentFile,
} from "@/lib/validators/evaluations";
import {
  createBehavioralEvaluation,
  seedDefaultEvaluationCriteria,
  type PendingAttachmentUpload,
} from "@/modules/evaluations/evaluations-service";
import type { DogRecord } from "@/types/crm";
import type {
  EvaluationCriterionRecord,
  EvaluationTemplateRecord,
} from "@/types/evaluations";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { cn } from "cn";

interface EvaluationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  evaluatorName?: string | null;
  dogs: DogRecord[];
  defaultDogId?: string;
  criteria: EvaluationCriterionRecord[];
  templates: EvaluationTemplateRecord[];
  onSaved: () => void;
  onCriteriaSeeded?: () => void;
}

interface DraftScore {
  criterionId: string;
  criterionName: string;
  score: number;
  notes: string;
}

interface DraftAttachment extends PendingAttachmentUpload {
  id: string;
  mediaType: "image" | "video";
}

function buildScoresFromCriteria(
  criteriaList: EvaluationCriterionRecord[],
  template?: EvaluationTemplateRecord | null
): DraftScore[] {
  const active = criteriaList.filter((c) => c.isActive);
  const filtered =
    template && template.criteriaIds.length > 0
      ? active.filter((c) => template.criteriaIds.includes(c.id))
      : active;

  return filtered.slice(0, 20).map((c) => ({
    criterionId: c.id,
    criterionName: c.name,
    score: 3,
    notes: "",
  }));
}

function EvaluationFormBody({
  onOpenChange,
  orgId,
  actorUid,
  evaluatorName,
  dogs,
  defaultDogId,
  criteria,
  templates,
  onSaved,
  onCriteriaSeeded,
}: Omit<EvaluationFormDialogProps, "open">) {
  const defaultTemplate = templates.find((t) => t.isDefault) ?? templates[0] ?? null;

  const [dogId, setDogId] = React.useState<string>(
    () => defaultDogId ?? dogs[0]?.id ?? ""
  );
  const [templateId, setTemplateId] = React.useState<string>(
    () => defaultTemplate?.id ?? "all"
  );
  const [evaluatedAtDate, setEvaluatedAtDate] = React.useState<string>(() =>
    toInputDateValue(new Date())
  );
  const [scores, setScores] = React.useState<DraftScore[]>(() =>
    buildScoresFromCriteria(criteria, defaultTemplate)
  );
  const [summary, setSummary] = React.useState("");
  const [recommendations, setRecommendations] = React.useState("");
  const [attachments, setAttachments] = React.useState<DraftAttachment[]>([]);

  const [saving, setSaving] = React.useState(false);
  const [seeding, setSeeding] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const selectedDog = dogs.find((d) => d.id === dogId);

  const overallPreview = React.useMemo(() => {
    if (scores.length === 0) return "—";
    const avg = scores.reduce((acc, s) => acc + s.score, 0) / scores.length;
    return avg.toFixed(2);
  }, [scores]);

  function handleTemplateChange(nextTplId: string) {
    setTemplateId(nextTplId);
    const tpl = nextTplId === "all" ? null : templates.find((t) => t.id === nextTplId);
    setScores(buildScoresFromCriteria(criteria, tpl));
  }

  async function handleSeedCriteriaNow() {
    setSeeding(true);
    setError(null);
    try {
      await seedDefaultEvaluationCriteria({ orgId, actorUid });
      onCriteriaSeeded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar critérios padrão.");
    } finally {
      setSeeding(false);
    }
  }

  function handleAddFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList) return;
    setError(null);

    const added: DraftAttachment[] = [];
    for (const file of Array.from(fileList)) {
      if (attachments.length + added.length >= 10) {
        setError("Limite máximo de 10 anexos por avaliação.");
        break;
      }
      const res = validateEvaluationAttachmentFile(file);
      if ("error" in res) {
        setError(res.error);
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        caption: "",
        mediaType: res.mediaType,
      });
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
    event.target.value = "";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedDog) {
      setError("Selecione o cão avaliado.");
      return;
    }

    const activeTemplate =
      templateId !== "all" ? templates.find((t) => t.id === templateId) : undefined;

    const parsed = evaluationFormSchema.safeParse({
      dogId: selectedDog.id,
      tutorId: selectedDog.tutorId,
      templateId: activeTemplate?.id,
      templateName: activeTemplate?.name,
      evaluatedAtDate,
      scores,
      summary,
      recommendations,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos da avaliação.");
      return;
    }

    setSaving(true);
    setUploadStatus(null);

    try {
      await createBehavioralEvaluation({
        orgId,
        actorUid,
        evaluatorName,
        data: parsed.data,
        attachments: attachments.map((a) => ({ file: a.file, caption: a.caption })),
        onUploadProgress: (index, total, pct) => {
          setUploadStatus(`Enviando anexo ${index + 1} de ${total} (${pct}%)...`);
        },
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível registrar a avaliação."
      );
    } finally {
      setSaving(false);
      setUploadStatus(null);
    }
  }

  if (criteria.filter((c) => c.isActive).length === 0) {
    return (
      <div className="space-y-4 py-2">
        <Alert className="rounded-xl border-primary/20 bg-sage-soft/75">
          <AlertDescription className="text-xs space-y-3">
            <p>
              Sua organização ainda não possui critérios ativos de avaliação. Você pode gerar os{" "}
              <strong>10 critérios oficiais</strong> agora com 1 clique.
            </p>
            <Button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCriteriaNow()}
              className="h-9 rounded-xl"
            >
              {seeding ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Inicializar 10 critérios padrão</span>
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-1">
          <Label className="text-xs font-medium">Cão avaliado *</Label>
          <Select
            value={dogId}
            disabled={Boolean(defaultDogId) || saving}
            onValueChange={(next) => {
              if (next) setDogId(next);
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {dogs.find((d) => d.id === dogId)?.name ?? "Selecione"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {dogs.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-1">
          <Label className="text-xs font-medium">Modelo</Label>
          <Select
            value={templateId}
            disabled={saving}
            onValueChange={(next) => {
              if (next) handleTemplateChange(next);
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {templateId === "all"
                  ? "Todos os critérios ativos"
                  : (templates.find((t) => t.id === templateId)?.name ??
                      "Todos os critérios ativos")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os critérios ativos</SelectItem>
              {templates
                .filter((t) => t.isActive)
                .map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-1">
          <Label htmlFor="eval-date" className="text-xs font-medium">
            Data da avaliação *
          </Label>
          <Input
            id="eval-date"
            type="date"
            disabled={saving}
            value={evaluatedAtDate}
            onChange={(e) => setEvaluatedAtDate(e.target.value)}
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      {/* Lista de Critérios (1 a 5) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-primary">
            Critérios comportamentais (1 a 5)
          </p>
          <Badge className="rounded-full bg-primary text-primary-foreground font-mono text-xs">
            Média: {overallPreview}/5
          </Badge>
        </div>

        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {scores.map((entry, idx) => (
            <div
              key={entry.criterionId}
              className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{entry.criterionName}</span>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((scoreVal) => (
                    <button
                      key={scoreVal}
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setScores((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, score: scoreVal } : item
                          )
                        )
                      }
                      className={cn(
                        "size-10 sm:size-9 rounded-lg text-xs font-semibold border transition-colors",
                        entry.score === scoreVal
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-card text-muted-foreground border-border hover:text-foreground"
                      )}
                    >
                      {scoreVal}
                    </button>
                  ))}
                </div>
              </div>

              <Input
                disabled={saving}
                value={entry.notes}
                onChange={(e) =>
                  setScores((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, notes: e.target.value } : item
                    )
                  )
                }
                placeholder="Observação específica deste critério (opcional)"
                className="h-9 rounded-lg bg-card text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="eval-summary" className="text-xs font-medium">
            Comentário geral
          </Label>
          <Textarea
            id="eval-summary"
            rows={3}
            disabled={saving}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Síntese do comportamento observado durante a sessão..."
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="eval-recs" className="text-xs font-medium">
            Recomendações iniciais
          </Label>
          <Textarea
            id="eval-recs"
            rows={3}
            disabled={saving}
            value={recommendations}
            onChange={(e) => setRecommendations(e.target.value)}
            placeholder="Orientações imediatas e prioridades de treino..."
            className="rounded-xl"
          />
        </div>
      </div>

      {/* Anexos (Fotos e Vídeos) */}
      <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-foreground">
              Fotos e Vídeos da avaliação ({attachments.length}/10)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Armazenamento privado autorizado (imagens até 15 MB · vídeos MP4/MOV/WebM até 100 MB).
            </p>
          </div>
          <div className="flex gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
              <Upload className="size-3.5" />
              <span>Galeria</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                className="sr-only"
                disabled={saving}
                onChange={handleAddFiles}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
              <Camera className="size-3.5" />
              <span>Câmera</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                capture="environment"
                className="sr-only"
                disabled={saving}
                onChange={handleAddFiles}
              />
            </label>
          </div>
        </div>

        {attachments.length > 0 && (
          <div className="space-y-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-border bg-card p-2.5"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {att.mediaType === "video" ? (
                    <FileVideo className="size-4 text-primary shrink-0" />
                  ) : (
                    <ImageIcon className="size-4 text-sage shrink-0" />
                  )}
                  <span className="text-xs font-medium truncate">{att.file.name}</span>
                </div>
                <Input
                  value={att.caption ?? ""}
                  disabled={saving}
                  onChange={(e) =>
                    setAttachments((prev) =>
                      prev.map((item) =>
                        item.id === att.id ? { ...item, caption: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Legenda (opcional)"
                  className="h-8 text-xs sm:w-44"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={saving}
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label="Remover anexo"
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {uploadStatus && (
        <div className="text-xs font-medium text-primary flex items-center gap-2">
          <Loader2 className="size-3.5 animate-spin" />
          <span>{uploadStatus}</span>
        </div>
      )}

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => onOpenChange(false)}
          className="h-10 rounded-xl"
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={saving} className="h-10 px-5 rounded-xl">
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Registrando...</span>
            </>
          ) : (
            "Registrar avaliação"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EvaluationFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  evaluatorName,
  dogs,
  defaultDogId,
  criteria,
  templates,
  onSaved,
  onCriteriaSeeded,
}: EvaluationFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92dvh] overflow-y-auto bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>Nova Avaliação Comportamental</DialogTitle>
          <DialogDescription>
            Avaliações anteriores são preservadas integralmente no histórico para comparação real de
            evolução.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <EvaluationFormBody
            key={`${defaultDogId ?? "any"}-${criteria.length}-${templates.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            evaluatorName={evaluatorName}
            dogs={dogs}
            defaultDogId={defaultDogId}
            criteria={criteria}
            templates={templates}
            onSaved={onSaved}
            onCriteriaSeeded={onCriteriaSeeded}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
