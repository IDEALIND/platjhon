"use client";

import * as React from "react";
import {
  Calendar,
  ClipboardCheck,
  FileVideo,
  Image as ImageIcon,
  Lock,
  Plus,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateRecife } from "@/lib/utils/formatters";
import { EvaluationCharts } from "@/modules/evaluations/components/evaluation-charts";
import type { BehavioralEvaluationRecord } from "@/types/evaluations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface EvaluationHistoryPanelProps {
  evaluations: BehavioralEvaluationRecord[];
  dogName?: string;
  canCreate?: boolean;
  onCreateClick?: () => void;
}

export function EvaluationHistoryPanel({
  evaluations,
  dogName,
  canCreate = false,
  onCreateClick,
}: EvaluationHistoryPanelProps) {
  if (evaluations.length === 0) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title={
          dogName
            ? `Nenhuma avaliação registrada para ${dogName}`
            : "Nenhuma avaliação registrada"
        }
        description="As notas de 1 a 5, comentários, fotos/vídeos e gráficos comparativos aparecerão aqui assim que a primeira avaliação for registrada."
        actionLabel={canCreate ? "Registrar primeira avaliação" : undefined}
        onAction={canCreate ? onCreateClick : undefined}
      />
    );
  }

  const latest = evaluations[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              Última média geral
            </p>
            <p className="font-heading text-2xl font-semibold text-primary tabular-nums">
              {latest.overallScore.toFixed(2)} / 5
            </p>
          </div>
          <div className="h-9 w-px bg-border hidden sm:block" />
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              Avaliações registradas
            </p>
            <p className="font-heading text-2xl font-semibold text-foreground tabular-nums">
              {evaluations.length}
            </p>
          </div>
          <div className="h-9 w-px bg-border hidden sm:block" />
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              Última data
            </p>
            <p className="text-sm font-semibold text-foreground">
              {formatDateRecife(latest.evaluatedAt)}
            </p>
          </div>
        </div>

        {canCreate && onCreateClick && (
          <Button type="button" onClick={onCreateClick} className="h-10 rounded-xl shrink-0">
            <Plus className="size-4" />
            <span>Nova avaliação</span>
          </Button>
        )}
      </div>

      {/* Gráficos reais */}
      <EvaluationCharts evaluations={evaluations} />

      {/* Linha do tempo histórica imutável */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-base font-semibold text-foreground">
            Histórico completo de avaliações
          </h3>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock className="size-3" />
            <span>Registros preservados (somente leitura)</span>
          </span>
        </div>

        <div className="space-y-3.5">
          {evaluations.map((ev, index) => (
            <article
              key={ev.id}
              className="card-surface rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge className="rounded-full bg-primary text-primary-foreground font-mono">
                    {ev.overallScore.toFixed(2)} / 5
                  </Badge>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Calendar className="size-3.5 text-sage" />
                    <span>{formatDateRecife(ev.evaluatedAt)}</span>
                  </span>
                  {index === 0 && (
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      Mais recente
                    </Badge>
                  )}
                  {ev.templateName && (
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      {ev.templateName}
                    </Badge>
                  )}
                </div>
                {ev.evaluatorName && (
                  <span className="text-xs text-muted-foreground">
                    Por: {ev.evaluatorName}
                  </span>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ev.scores.map((s) => (
                  <div
                    key={s.criterionId}
                    className="rounded-xl border border-border/80 bg-background/60 px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground truncate">
                        {s.criterionName || s.criterionId}
                      </span>
                      <span className="font-mono font-semibold text-primary shrink-0">
                        {s.score}/5
                      </span>
                    </div>
                    {s.notes && (
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {s.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {(ev.summary || ev.recommendations) && (
                <div className="grid gap-3 sm:grid-cols-2 pt-1 text-xs">
                  {ev.summary && (
                    <div className="rounded-xl bg-muted/35 p-3 space-y-1">
                      <p className="font-semibold text-foreground">Comentário geral</p>
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                        {ev.summary}
                      </p>
                    </div>
                  )}
                  {ev.recommendations && (
                    <div className="rounded-xl bg-sage-soft/50 p-3 space-y-1">
                      <p className="font-semibold text-primary">Recomendações</p>
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                        {ev.recommendations}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {ev.attachments && ev.attachments.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold text-foreground">
                    Anexos da avaliação ({ev.attachments.length})
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {ev.attachments.map((att, attIdx) => (
                      <div
                        key={`${ev.id}-att-${attIdx}`}
                        className="rounded-xl border border-border bg-background overflow-hidden"
                      >
                        {att.url ? (
                          att.mediaType === "video" ? (
                            <video
                              controls
                              preload="metadata"
                              src={att.url}
                              className="w-full max-h-48 bg-black object-contain"
                            />
                          ) : (
                            <a href={att.url} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={att.url}
                                alt={att.caption || "Anexo da avaliação"}
                                className="w-full h-40 object-cover"
                              />
                            </a>
                          )
                        ) : (
                          <div className="h-32 flex items-center justify-center text-xs text-muted-foreground">
                            {att.mediaType === "video" ? (
                              <FileVideo className="size-5 mr-1.5" />
                            ) : (
                              <ImageIcon className="size-5 mr-1.5" />
                            )}
                            Mídia privada
                          </div>
                        )}
                        {att.caption && (
                          <p className="px-2.5 py-1.5 text-[11px] text-muted-foreground border-t border-border/60">
                            {att.caption}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
