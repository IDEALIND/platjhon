"use client";

import * as React from "react";
import {
  Award,
  Flag,
  MessageSquareReply,
  ShieldAlert,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife, formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  reviewReportSchema,
  reviewResponseSchema,
} from "@/lib/validators/reviews";
import {
  fetchDogsByTutor,
  fetchDogsPage,
  fetchTutorsPage,
} from "@/modules/crm/crm-service";
import {
  createReviewReport,
  fetchReviewReports,
  fetchReviewResponses,
  fetchTrainerReviews,
  resolveReviewReportByOwner,
  saveReviewResponse,
} from "@/modules/reviews/reviews-service";
import { TrainerReviewDialog } from "@/modules/reviews/components/trainer-review-dialog";
import { fetchAppointmentsList } from "@/modules/scheduling/scheduling-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import {
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  type ReviewReportReason,
  type ReviewReportRecord,
  type ReviewResponseRecord,
  type TrainerReviewRecord,
} from "@/types/reviews";
import type { AppointmentRecord } from "@/types/scheduling";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

export function ReviewsView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;
  const isAdmin = mode === "admin";
  const isOwner = claims.role === "owner";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [reviews, setReviews] = React.useState<TrainerReviewRecord[]>([]);
  const [responses, setResponses] = React.useState<ReviewResponseRecord[]>([]);
  const [reports, setReports] = React.useState<ReviewReportRecord[]>([]);
  const [completedAppts, setCompletedAppts] = React.useState<AppointmentRecord[]>(
    []
  );
  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);

  const [reviewAppt, setReviewAppt] = React.useState<AppointmentRecord | null>(null);
  const [replyReview, setReplyReview] = React.useState<TrainerReviewRecord | null>(
    null
  );
  const [replyMessage, setReplyMessage] = React.useState("");
  const [reportReview, setReportReview] =
    React.useState<TrainerReviewRecord | null>(null);
  const [reportReason, setReportReason] =
    React.useState<ReviewReportReason>("inaccurate");
  const [reportDetails, setReportDetails] = React.useState("");

  const [savingAction, setSavingAction] = React.useState(false);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId
    ? isAdmin
      ? `admin:${orgId}:${refreshTick}`
      : tutorId
      ? `tutor:${orgId}:${tutorId}:${refreshTick}`
      : null
    : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    (async () => {
      const [revList, respList, repList, apptsList, tutorsRes, dogsList] =
        await Promise.all([
          fetchTrainerReviews({ orgId, tutorId: isAdmin ? null : tutorId }),
          fetchReviewResponses({ orgId, tutorId: isAdmin ? null : tutorId }),
          isAdmin ? fetchReviewReports(orgId) : Promise.resolve<ReviewReportRecord[]>([]),
          isAdmin
            ? Promise.resolve<AppointmentRecord[]>([])
            : tutorId
            ? fetchAppointmentsList({ orgId, tutorId })
            : Promise.resolve<AppointmentRecord[]>([]),
          isAdmin ? fetchTutorsPage({ orgId, pageSize: 100 }) : Promise.resolve(null),
          isAdmin
            ? fetchDogsPage({ orgId, pageSize: 100 }).then((r) => r.items)
            : tutorId
            ? fetchDogsByTutor({ orgId, tutorId })
            : Promise.resolve<DogRecord[]>([]),
        ]);

      if (!active) return;
      setReviews(revList);
      setResponses(respList);
      setReports(repList);
      setCompletedAppts(apptsList.filter((a) => a.status === "completed"));
      setTutors(tutorsRes?.items ?? []);
      setDogs(dogsList);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as avaliações."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isAdmin, tutorId]);

  const responsesByReview = React.useMemo(() => {
    const map: Record<string, ReviewResponseRecord> = {};
    for (const r of responses) map[r.reviewId] = r;
    return map;
  }, [responses]);

  const reviewedIds = React.useMemo(
    () => new Set(reviews.map((r) => r.appointmentId)),
    [reviews]
  );

  const pendingAppointmentsToReview = React.useMemo(
    () => completedAppts.filter((a) => !reviewedIds.has(a.id)),
    [completedAppts, reviewedIds]
  );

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

  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.overallRating, 0) / reviews.length
        ).toFixed(2)
      : "—";

  const distribution = React.useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const k = Math.min(5, Math.max(1, Math.round(r.overallRating))) as
        | 1
        | 2
        | 3
        | 4
        | 5;
      counts[k] += 1;
    }
    return counts;
  }, [reviews]);

  async function handleSaveReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!orgId || !user || !replyReview) return;
    setError(null);
    const parsed = reviewResponseSchema.safeParse({ message: replyMessage });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique a resposta.");
      return;
    }
    setSavingAction(true);
    try {
      await saveReviewResponse({
        orgId,
        review: replyReview,
        existingResponse: responsesByReview[replyReview.id],
        actorUid: user.uid,
        responderName: user.displayName ?? user.email ?? "JHON DOG TRAINER",
        data: parsed.data,
      });
      setReplyReview(null);
      setReplyMessage("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar resposta.");
    } finally {
      setSavingAction(false);
    }
  }

  async function handleSendReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!orgId || !user || !reportReview) return;
    setError(null);
    const parsed = reviewReportSchema.safeParse({
      reason: reportReason,
      details: reportDetails,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique a denúncia.");
      return;
    }
    setSavingAction(true);
    try {
      await createReviewReport({
        orgId,
        reviewId: reportReview.id,
        actorUid: user.uid,
        data: parsed.data,
      });
      setReportReview(null);
      setReportDetails("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reportar avaliação.");
    } finally {
      setSavingAction(false);
    }
  }

  async function handleResolveReport(
    report: ReviewReportRecord,
    status: "resolved" | "dismissed"
  ) {
    if (!user) return;
    setSavingAction(true);
    try {
      await resolveReviewReportByOwner({
        reportId: report.id,
        actorUid: user.uid,
        status,
        resolutionNotes:
          status === "resolved"
            ? "Revisado e tratado pelo proprietário."
            : "Denúncia arquivada.",
      });
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao moderar denúncia.");
    } finally {
      setSavingAction(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Avaliação do Adestrador" : "Avaliações do Adestrador"}
        description={
          isAdmin
            ? "Acompanhe feedbacks reais após atendimentos concluídos, responda oficialmente e gerencie moderação."
            : "Avalie os atendimentos concluídos com critérios claros de qualidade e leia o retorno oficial."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: "Avaliações" },
        ]}
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {/* Resumo & distribuição real */}
      {isAdmin && (
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="card-surface rounded-2xl p-5 flex flex-col justify-between">
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              Nota média geral
            </p>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-heading text-3xl font-semibold text-primary tabular-nums">
                {averageRating}
              </span>
              <span className="text-xs text-muted-foreground">
                / 5 ({reviews.length} avaliação(ões))
              </span>
            </div>
          </div>

          <div className="card-surface rounded-2xl p-5 lg:col-span-2 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground mb-1">
              Distribuição das avaliações
            </p>
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const count = distribution[star];
              const pct =
                reviews.length > 0
                  ? Math.round((count / reviews.length) * 100)
                  : 0;
              return (
                <div key={star} className="flex items-center gap-3 text-xs">
                  <span className="w-12 font-medium text-foreground tabular-nums">
                    {star} ★
                  </span>
                  <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-muted-foreground tabular-nums">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tutor: atendimentos concluídos aguardando avaliação */}
      {!isAdmin && pendingAppointmentsToReview.length > 0 && (
        <section className="rounded-2xl border border-primary/25 bg-sage-soft/35 p-4 sm:p-5 space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Atendimentos concluídos disponíveis para avaliar ({pendingAppointmentsToReview.length})
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {pendingAppointmentsToReview.map((appt) => (
              <div
                key={appt.id}
                className="rounded-xl border border-border bg-card p-3.5 flex items-center justify-between gap-3"
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-foreground">
                    {formatDateTimeRecife(appt.startAt)}
                  </p>
                  <p className="text-muted-foreground">
                    Cão: {dogsById[appt.dogId] ?? "Cão"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setReviewAppt(appt)}
                  className="h-9 rounded-xl text-xs shrink-0"
                >
                  <Star className="size-3.5" />
                  <span>Avaliar</span>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Nenhuma avaliação recebida ainda"
          description={
            isAdmin
              ? "As avaliações são liberadas automaticamente aos tutores após cada atendimento concluído."
              : "Após concluir um atendimento na agenda, você poderá avaliar pontualidade, clareza e cuidado com seu cão."
          }
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const reply = responsesByReview[rev.id];
            const tutorName = tutorsById[rev.tutorId];

            return (
              <article
                key={rev.id}
                className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge className="rounded-full bg-primary text-primary-foreground gap-1">
                      <Star className="size-3 fill-current" />
                      <span>{rev.overallRating} / 5</span>
                    </Badge>
                    {rev.wouldRecommend && (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        Recomenda
                      </Badge>
                    )}
                    {isAdmin && tutorName && (
                      <span className="text-xs font-medium text-foreground">
                        {tutorName}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDateRecife(rev.createdAt)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-xl bg-muted/35 px-3 py-2">
                    <span className="text-muted-foreground">Pontualidade:</span>{" "}
                    <strong className="text-foreground">
                      {rev.punctualityRating ?? rev.overallRating}/5
                    </strong>
                  </div>
                  <div className="rounded-xl bg-muted/35 px-3 py-2">
                    <span className="text-muted-foreground">Clareza:</span>{" "}
                    <strong className="text-foreground">
                      {rev.clarityRating ?? rev.overallRating}/5
                    </strong>
                  </div>
                  <div className="rounded-xl bg-muted/35 px-3 py-2">
                    <span className="text-muted-foreground">Cuidado:</span>{" "}
                    <strong className="text-foreground">
                      {rev.careRating ?? rev.overallRating}/5
                    </strong>
                  </div>
                </div>

                {rev.comment && (
                  <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                    “{rev.comment}”
                  </p>
                )}

                {reply && (
                  <div className="rounded-xl border border-primary/20 bg-sage-soft/45 p-3.5 space-y-1 text-xs">
                    <p className="font-semibold text-primary">
                      Resposta oficial · {reply.responderName || "Adestrador"}
                    </p>
                    <p className="text-foreground leading-relaxed whitespace-pre-line">
                      {reply.message}
                    </p>
                  </div>
                )}

                {isAdmin && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReplyReview(rev);
                        setReplyMessage(reply?.message ?? "");
                      }}
                      className="h-9 rounded-xl text-xs"
                    >
                      <MessageSquareReply className="size-3.5 text-primary" />
                      <span>{reply ? "Editar resposta" : "Responder"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setReportReview(rev);
                        setReportReason("inaccurate");
                        setReportDetails("");
                      }}
                      className="h-9 rounded-xl text-xs text-muted-foreground ml-auto"
                    >
                      <Flag className="size-3.5" />
                      <span>Reportar moderação</span>
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Fila de moderação (apenas staff / owner resolve) */}
      {isAdmin && reports.length > 0 && (
        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-primary" />
            <h3 className="font-heading text-base font-semibold text-foreground">
              Moderação de avaliações ({reports.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-border bg-background/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      {REPORT_STATUS_LABELS[rep.status]}
                    </Badge>
                    <span className="font-semibold text-foreground">
                      {REPORT_REASON_LABELS[rep.reason]}
                    </span>
                  </div>
                  {rep.details && (
                    <p className="text-muted-foreground">{rep.details}</p>
                  )}
                </div>

                {isOwner && (rep.status === "open" || rep.status === "under_review") && (
                  <div className="flex gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingAction}
                      onClick={() => void handleResolveReport(rep, "resolved")}
                      className="h-8 rounded-lg text-xs"
                    >
                      Resolver
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingAction}
                      onClick={() => void handleResolveReport(rep, "dismissed")}
                      className="h-8 rounded-lg text-xs"
                    >
                      Arquivar
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal de avaliação do Tutor */}
      {!isAdmin && orgId && tutorId && user && (
        <TrainerReviewDialog
          appointment={reviewAppt}
          dogName={reviewAppt ? dogsById[reviewAppt.dogId] : undefined}
          open={Boolean(reviewAppt)}
          onOpenChange={(next) => {
            if (!next) setReviewAppt(null);
          }}
          orgId={orgId}
          tutorId={tutorId}
          actorUid={user.uid}
          onSaved={reload}
        />
      )}

      {/* Modal de resposta oficial */}
      <Dialog
        open={Boolean(replyReview)}
        onOpenChange={(next) => {
          if (!next) setReplyReview(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              Resposta Oficial à Avaliação
            </DialogTitle>
            <DialogDescription>
              Visível ao tutor junto da avaliação enviada.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveReply(e)} className="space-y-4">
            <Textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="Agradeça ou reforce os próximos passos combinados..."
              rows={3}
              className="rounded-xl"
            />
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReplyReview(null)}
                className="h-10 rounded-xl"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={savingAction} className="h-10 rounded-xl">
                Salvar resposta
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de denúncia / moderação */}
      <Dialog
        open={Boolean(reportReview)}
        onOpenChange={(next) => {
          if (!next) setReportReview(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              Reportar para Moderação
            </DialogTitle>
            <DialogDescription>
              Sinalize ao proprietário caso o comentário contenha abuso ou conteúdo impróprio.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSendReport(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Motivo</Label>
              <Select
                value={reportReason}
                onValueChange={(next) => {
                  if (next) setReportReason(next as ReviewReportReason);
                }}
              >
                <SelectTrigger className="h-10 rounded-xl">
                  <SelectValue>{REPORT_REASON_LABELS[reportReason]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REPORT_REASON_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Justificativa detalhada</Label>
              <Textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                rows={3}
                className={cn("rounded-xl")}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportReview(null)}
                className="h-10 rounded-xl"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={savingAction} className="h-10 rounded-xl">
                Enviar para moderação
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
