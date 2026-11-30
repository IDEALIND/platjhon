"use client";

import * as React from "react";
import { CheckCircle2, Clock, Loader2, Video } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { videoReviewFormSchema } from "@/lib/validators/videos-notifications";
import { fetchDogsPage, fetchTutorsPage } from "@/modules/crm/crm-service";
import {
  fetchVideoSubmissions,
  reviewVideoSubmissionByStaff,
} from "@/modules/videos/videos-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import {
  VIDEO_STATUS_LABELS,
  type VideoSubmissionRecord,
  type VideoSubmissionStatus,
} from "@/types/videos-notifications";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export function VideosAdminView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [statusFilter, setStatusFilter] = React.useState<
    VideoSubmissionStatus | "all"
  >("awaiting_review");
  const [videos, setVideos] = React.useState<VideoSubmissionRecord[]>([]);
  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);

  const [reviewingVideo, setReviewingVideo] =
    React.useState<VideoSubmissionRecord | null>(null);
  const [feedback, setFeedback] = React.useState("");
  const [nextStatus, setNextStatus] = React.useState<"in_review" | "reviewed">(
    "reviewed"
  );
  const [saving, setSaving] = React.useState(false);

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId ? `${orgId}:${statusFilter}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    Promise.all([
      fetchVideoSubmissions({
        orgId,
        statusFilter: statusFilter === "all" ? undefined : statusFilter,
      }),
      fetchTutorsPage({ orgId, pageSize: 100 }),
      fetchDogsPage({ orgId, pageSize: 100 }),
    ])
      .then(([vidList, tutRes, dogRes]) => {
        if (!active) return;
        setVideos(vidList);
        setTutors(tutRes.items);
        setDogs(dogRes.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os vídeos enviados."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, statusFilter]);

  const tutorsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of tutors) map[t.id] = t.name;
    return map;
  }, [tutors]);

  const dogsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of dogs) map[d.id] = d.name;
    return map;
  }, [dogs]);

  async function handleSaveReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !reviewingVideo) return;
    setError(null);

    const parsed = videoReviewFormSchema.safeParse({
      status: nextStatus,
      trainerFeedback: feedback,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique o feedback.");
      return;
    }

    setSaving(true);
    try {
      await reviewVideoSubmissionByStaff({
        submissionId: reviewingVideo.id,
        actorUid: user.uid,
        data: parsed.data,
      });
      setReviewingVideo(null);
      setFeedback("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar análise.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vídeos para Análise"
        description="Assista aos treinos enviados pelos tutores, registre orientações técnicas e libere o retorno com notificação."
        breadcrumbs={[
          { label: "Painel Geral", href: "/admin" },
          { label: "Vídeos para Análise" },
        ]}
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["awaiting_review", "Aguardando análise"],
            ["in_review", "Em análise"],
            ["reviewed", "Analisados"],
            ["all", "Todos"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={statusFilter === key ? "default" : "outline"}
            onClick={() => setStatusFilter(key)}
            className="h-9 rounded-xl text-xs"
          >
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : videos.length === 0 ? (
        <EmptyState
          icon={Video}
          title="Nenhum vídeo neste filtro"
          description="Vídeos privados enviados pelos tutores em Evolução & Vídeos ou Prontuário aparecerão aqui para análise."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {videos.map((vid) => (
            <article
              key={vid.id}
              className="card-surface rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {vid.videoUrl ? (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={vid.videoUrl}
                    className="w-full max-h-64 bg-black object-contain"
                  />
                ) : (
                  <div className="h-44 flex items-center justify-center bg-muted/30 text-xs text-muted-foreground">
                    Vídeo privado em processamento
                  </div>
                )}

                <div className="p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant={vid.status === "reviewed" ? "default" : "secondary"}
                      className="rounded-full text-[11px]"
                    >
                      {VIDEO_STATUS_LABELS[vid.status]}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" />
                      <span>{formatDateTimeRecife(vid.createdAt)}</span>
                    </span>
                  </div>

                  <div>
                    <h3 className="font-heading text-base font-semibold text-foreground">
                      {vid.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Cão: {dogsById[vid.dogId] ?? "Cão"} · Tutor:{" "}
                      {tutorsById[vid.tutorId] ?? "Tutor"}
                    </p>
                  </div>

                  {vid.tutorNotes && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      <strong>Tutor:</strong> {vid.tutorNotes}
                    </p>
                  )}

                  {vid.trainerFeedback && (
                    <div className="rounded-xl bg-sage-soft/50 border border-primary/20 p-3 text-xs space-y-1">
                      <p className="font-semibold text-primary">
                        Feedback registrado
                      </p>
                      <p className="text-foreground whitespace-pre-line">
                        {vid.trainerFeedback}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-border/70 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setReviewingVideo(vid);
                    setFeedback(vid.trainerFeedback ?? "");
                    setNextStatus(
                      vid.status === "awaiting_review" ? "reviewed" : "reviewed"
                    );
                  }}
                  className="h-9 rounded-xl text-xs"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    {vid.status === "reviewed" ? "Atualizar parecer" : "Analisar e responder"}
                  </span>
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(reviewingVideo)}
        onOpenChange={(next) => {
          if (!next) setReviewingVideo(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              Parecer Técnico · {reviewingVideo?.title}
            </DialogTitle>
            <DialogDescription>
              O tutor receberá notificação assim que a análise for concluída.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveReview(e)} className="space-y-4">
            <div className="flex gap-2">
              {(["in_review", "reviewed"] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={nextStatus === st ? "default" : "outline"}
                  onClick={() => setNextStatus(st)}
                  className="h-9 rounded-xl text-xs"
                >
                  {VIDEO_STATUS_LABELS[st]}
                </Button>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Orientações e retorno ao tutor *</Label>
              <Textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Pontos fortes, timing da marcação, ajustes para o próximo treino..."
                rows={4}
                className="rounded-xl"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewingVideo(null)}
                className="h-10 rounded-xl"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving} className="h-10 rounded-xl">
                {saving && <Loader2 className="size-4 animate-spin" />}
                <span>Salvar feedback</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
