"use client";

import * as React from "react";
import { AlertCircle, Loader2, Star } from "lucide-react";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { trainerReviewFormSchema } from "@/lib/validators/reviews";
import { submitTrainerReview } from "@/modules/reviews/reviews-service";
import type { AppointmentRecord } from "@/types/scheduling";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface TrainerReviewDialogProps {
  appointment: AppointmentRecord | null;
  dogName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  tutorId: string;
  actorUid: string;
  onSaved: () => void;
}

function StarRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={cn(
              "size-9 rounded-lg border flex items-center justify-center transition-colors",
              n <= value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground border-border hover:bg-muted"
            )}
            aria-label={`${label}: ${n} estrela(s)`}
          >
            <Star className={cn("size-4", n <= value && "fill-current")} />
          </button>
        ))}
      </div>
    </div>
  );
}

function TrainerReviewBody({
  appointment,
  dogName,
  onOpenChange,
  orgId,
  tutorId,
  actorUid,
  onSaved,
}: Omit<TrainerReviewDialogProps, "open"> & {
  appointment: AppointmentRecord;
}) {
  const [overallRating, setOverallRating] = React.useState(5);
  const [punctualityRating, setPunctualityRating] = React.useState(5);
  const [clarityRating, setClarityRating] = React.useState(5);
  const [careRating, setCareRating] = React.useState(5);
  const [wouldRecommend, setWouldRecommend] = React.useState(true);
  const [comment, setComment] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = trainerReviewFormSchema.safeParse({
      appointmentId: appointment.id,
      overallRating,
      punctualityRating,
      clarityRating,
      careRating,
      wouldRecommend,
      comment,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados da avaliação.");
      return;
    }

    setSaving(true);
    try {
      await submitTrainerReview({
        orgId,
        tutorId,
        actorUid,
        appointment,
        data: parsed.data,
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar sua avaliação."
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

      <div className="rounded-xl bg-muted/35 p-3 text-xs text-muted-foreground">
        Atendimento em{" "}
        <strong className="text-foreground">
          {formatDateTimeRecife(appointment.startAt)}
        </strong>
        {dogName ? ` · Cão: ${dogName}` : ""}
      </div>

      <div className="space-y-2.5">
        <StarRow
          label="Nota geral do atendimento"
          value={overallRating}
          onChange={setOverallRating}
        />
        <StarRow
          label="Pontualidade"
          value={punctualityRating}
          onChange={setPunctualityRating}
        />
        <StarRow
          label="Clareza das explicações"
          value={clarityRating}
          onChange={setClarityRating}
        />
        <StarRow
          label="Cuidado e manejo com o cão"
          value={careRating}
          onChange={setCareRating}
        />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2.5 text-xs">
        <span className="font-medium text-foreground">
          Você recomendaria o adestrador?
        </span>
        <Switch checked={wouldRecommend} onCheckedChange={setWouldRecommend} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rev-comment" className="text-xs">
          Comentário sobre a sessão (opcional)
        </Label>
        <Textarea
          id="rev-comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Conte como foi o atendimento e o que mais ajudou você e seu cão..."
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
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>{saving ? "Enviando..." : "Enviar avaliação"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TrainerReviewDialog({
  appointment,
  dogName,
  open,
  onOpenChange,
  orgId,
  tutorId,
  actorUid,
  onSaved,
}: TrainerReviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Avaliar Atendimento
          </DialogTitle>
          <DialogDescription>
            Avaliação única e transparente por atendimento concluído.
          </DialogDescription>
        </DialogHeader>
        {open && appointment && (
          <TrainerReviewBody
            key={appointment.id}
            appointment={appointment}
            dogName={dogName}
            onOpenChange={onOpenChange}
            orgId={orgId}
            tutorId={tutorId}
            actorUid={actorUid}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
