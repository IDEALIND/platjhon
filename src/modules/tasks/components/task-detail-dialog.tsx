"use client";

import * as React from "react";
import {
  AlertCircle,
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  Play,
  RotateCcw,
  Upload,
} from "lucide-react";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  taskReviewSchema,
  taskSubmissionFormSchema,
  validateTaskProofFile,
} from "@/lib/validators/tasks-services";
import {
  cancelTaskAssignmentByStaff,
  fetchTaskSubmissions,
  reviewTaskAssignmentByStaff,
  startTaskAssignment,
  submitTaskProof,
} from "@/modules/tasks/tasks-service";
import {
  isTaskAssignmentOverdue,
  type TaskAssignmentRecord,
  type TaskAssignmentStatus,
  type TaskSubmissionRecord,
} from "@/types/tasks-services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

const STATUS_LABELS: Record<TaskAssignmentStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  submitted: "Enviada p/ revisão",
  approved: "Aprovada",
  needs_revision: "Correção solicitada",
  cancelled: "Cancelada",
};

interface TaskDetailDialogProps {
  assignment: TaskAssignmentRecord | null;
  dogName?: string;
  tutorName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  isAdmin: boolean;
  onChanged: () => void;
}

function TaskDetailBody({
  assignment,
  dogName,
  tutorName,
  onOpenChange,
  orgId,
  actorUid,
  isAdmin,
  onChanged,
}: Omit<TaskDetailDialogProps, "open"> & { assignment: TaskAssignmentRecord }) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [submissions, setSubmissions] = React.useState<TaskSubmissionRecord[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);

  const [notes, setNotes] = React.useState("");
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);

  const [reviewNotes, setReviewNotes] = React.useState(
    () => assignment.reviewNotes ?? ""
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = `${orgId}:${assignment.id}:${refreshTick}`;
  const loadingSubs = resolvedKey !== queryKey;

  React.useEffect(() => {
    let active = true;
    fetchTaskSubmissions({
      orgId,
      assignmentId: assignment.id,
      tutorId: isAdmin ? null : assignment.tutorId,
    })
      .then((list) => {
        if (!active) return;
        setSubmissions(list);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Erro ao carregar comprovações."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, assignment.id, assignment.tutorId, isAdmin]);

  const overdue = isTaskAssignmentOverdue(assignment);
  const canTutorSubmit =
    !isAdmin &&
    (assignment.status === "pending" ||
      assignment.status === "in_progress" ||
      assignment.status === "needs_revision");

  const latestPendingSubmission = submissions.find(
    (s) => s.reviewStatus === "pending"
  );

  function handleProofChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const res = validateTaskProofFile(file);
    if ("error" in res) {
      setError(res.error);
      event.target.value = "";
      return;
    }
    setError(null);
    setProofFile(file);
  }

  async function handleStart() {
    setSaving(true);
    setError(null);
    try {
      await startTaskAssignment(assignment.id);
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao iniciar tarefa.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitProof(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (assignment.requiresProof && !proofFile) {
      setError("Esta tarefa solicita uma foto ou vídeo de comprovação.");
      return;
    }

    const parsed = taskSubmissionFormSchema.safeParse({ notes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }

    setSaving(true);
    setUploadPct(null);
    try {
      await submitTaskProof({
        orgId,
        assignment,
        actorUid,
        data: parsed.data,
        proofFile,
        onUploadProgress: setUploadPct,
      });
      setRefreshTick((n) => n + 1);
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao enviar comprovação."
      );
    } finally {
      setSaving(false);
      setUploadPct(null);
    }
  }

  async function handleReview(decision: "approved" | "needs_revision") {
    setError(null);
    const parsed = taskReviewSchema.safeParse({ decision, reviewNotes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique o feedback.");
      return;
    }

    setSaving(true);
    try {
      await reviewTaskAssignmentByStaff({
        assignmentId: assignment.id,
        actorUid,
        latestPendingSubmissionId: latestPendingSubmission?.id ?? null,
        data: parsed.data,
      });
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao revisar tarefa.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    setSaving(true);
    setError(null);
    try {
      await cancelTaskAssignmentByStaff(assignment.id);
      onChanged();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao cancelar tarefa.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-2xl border border-border bg-muted/25 p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              assignment.status === "approved"
                ? "default"
                : assignment.status === "needs_revision"
                ? "destructive"
                : "secondary"
            }
            className="rounded-full text-[11px]"
          >
            {STATUS_LABELS[assignment.status]}
          </Badge>
          {overdue && (
            <Badge variant="destructive" className="rounded-full text-[11px]">
              Atrasada
            </Badge>
          )}
          <span className="inline-flex items-center gap-1 text-muted-foreground ml-auto">
            <Clock className="size-3.5 text-sage" />
            <span>Prazo: {formatDateRecife(assignment.dueAt)}</span>
          </span>
        </div>

        {(dogName || tutorName) && (
          <p className="text-foreground font-medium">
            {dogName ? `Cão: ${dogName}` : ""}
            {tutorName && isAdmin ? ` · Tutor: ${tutorName}` : ""}
          </p>
        )}

        {assignment.instructions && (
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line pt-1">
            {assignment.instructions}
          </p>
        )}

        {assignment.reviewNotes && (
          <div className="rounded-xl bg-sage-soft/50 border border-primary/20 p-3 space-y-1">
            <p className="font-semibold text-primary">Retorno do adestrador</p>
            <p className="text-foreground whitespace-pre-line">
              {assignment.reviewNotes}
            </p>
          </div>
        )}
      </div>

      {/* Fluxo do Tutor: iniciar e enviar comprovação */}
      {canTutorSubmit && (
        <div className="space-y-4">
          {assignment.status === "pending" && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void handleStart()}
              className="h-11 w-full rounded-xl"
            >
              <Play className="size-4 text-primary" />
              <span>Marcar como “Em andamento”</span>
            </Button>
          )}

          <form
            onSubmit={(e) => void handleSubmitProof(e)}
            className="rounded-2xl border border-primary/20 bg-card p-4 space-y-3.5"
          >
            <p className="text-xs font-semibold text-foreground">
              {assignment.requiresProof
                ? "Enviar comprovação (foto ou vídeo obrigatório)"
                : "Concluir e enviar registro ao adestrador"}
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="proof-file" className="text-xs flex items-center gap-1.5">
                <Camera className="size-3.5 text-primary" />
                <span>Foto ou vídeo da prática (câmera / galeria)</span>
              </Label>
              <Input
                id="proof-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                onChange={handleProofChange}
                className="h-11 rounded-xl text-xs cursor-pointer"
              />
              {proofFile && (
                <p className="text-[11px] text-primary font-medium truncate">
                  Selecionado: {proofFile.name}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proof-notes" className="text-xs">
                Como foi a execução?
              </Label>
              <Textarea
                id="proof-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Conte se o cão respondeu bem, tempo praticado ou dúvidas..."
                rows={3}
                className="rounded-xl"
              />
            </div>

            {uploadPct !== null && (
              <p className="text-xs font-medium text-primary flex items-center gap-2">
                <Loader2 className="size-3.5 animate-spin" />
                <span>Enviando arquivo privado ({uploadPct}%)...</span>
              </p>
            )}

            <Button type="submit" disabled={saving} className="h-11 w-full rounded-xl">
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              <span>{saving ? "Enviando..." : "Enviar comprovação para análise"}</span>
            </Button>
          </form>
        </div>
      )}

      {/* Fluxo do Adestrador: revisar comprovação */}
      {isAdmin && assignment.status !== "cancelled" && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <p className="text-xs font-semibold text-foreground">
            Revisão do adestrador
          </p>
          <Textarea
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Escreva orientações, elogios ou o que ajustar antes de aprovar..."
            rows={2}
            className="rounded-xl"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleReview("approved")}
              className="h-10 rounded-xl flex-1 sm:flex-none"
            >
              <CheckCircle2 className="size-4" />
              <span>Aprovar tarefa</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void handleReview("needs_revision")}
              className="h-10 rounded-xl flex-1 sm:flex-none"
            >
              <RotateCcw className="size-4" />
              <span>Solicitar correção</span>
            </Button>
            {assignment.status !== "approved" && (
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => void handleCancel()}
                className="h-10 rounded-xl text-destructive hover:text-destructive ml-auto"
              >
                <Ban className="size-4" />
                <span>Cancelar</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Histórico de comprovações */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-foreground">
          Comprovações e histórico ({submissions.length})
        </p>
        {loadingSubs ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : submissions.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            Nenhuma comprovação enviada ainda.
          </p>
        ) : (
          <div className="space-y-3">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-border bg-background/70 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="rounded-full text-[10px]">
                    {sub.reviewStatus === "approved"
                      ? "Aprovada"
                      : sub.reviewStatus === "needs_revision"
                      ? "Ajuste solicitado"
                      : "Aguardando análise"}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateRecife(sub.createdAt)}
                  </span>
                </div>

                {sub.mediaUrl && (
                  <div className="rounded-lg overflow-hidden border border-border bg-muted/20">
                    {sub.mediaType === "video" ? (
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={sub.mediaUrl}
                        className="w-full max-h-56 bg-black object-contain"
                      />
                    ) : (
                      <a href={sub.mediaUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sub.mediaUrl}
                          alt="Comprovação da tarefa"
                          className="w-full max-h-56 object-cover"
                        />
                      </a>
                    )}
                  </div>
                )}

                {!sub.mediaUrl && sub.mediaType && sub.mediaType !== "none" && (
                  <p className="inline-flex items-center gap-1 text-muted-foreground">
                    {sub.mediaType === "video" ? (
                      <FileVideo className="size-3.5" />
                    ) : (
                      <ImageIcon className="size-3.5" />
                    )}
                    <span>Anexo registrado</span>
                  </p>
                )}

                {sub.notes && (
                  <p className="text-foreground leading-relaxed">{sub.notes}</p>
                )}
                {sub.feedback && (
                  <p className="text-primary bg-sage-soft/45 rounded-lg px-2.5 py-1.5">
                    <strong>Feedback:</strong> {sub.feedback}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function TaskDetailDialog({
  assignment,
  dogName,
  tutorName,
  open,
  onOpenChange,
  orgId,
  actorUid,
  isAdmin,
  onChanged,
}: TaskDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {assignment?.title ?? "Detalhes da tarefa"}
          </DialogTitle>
          <DialogDescription>
            Acompanhamento de prazo, envio de comprovação e revisão do adestrador.
          </DialogDescription>
        </DialogHeader>
        {open && assignment && (
          <TaskDetailBody
            key={assignment.id}
            assignment={assignment}
            dogName={dogName}
            tutorName={tutorName}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            isAdmin={isAdmin}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
