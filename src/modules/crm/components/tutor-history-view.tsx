"use client";

import * as React from "react";
import {
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  History,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { fetchDogsByTutor } from "@/modules/crm/crm-service";
import { fetchDogEvaluations } from "@/modules/evaluations/evaluations-service";
import { fetchAppointmentsList } from "@/modules/scheduling/scheduling-service";
import { fetchTaskAssignmentsPage } from "@/modules/tasks/tasks-service";
import { fetchVideoSubmissions } from "@/modules/videos/videos-service";
import type { DogRecord } from "@/types/crm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface TimelineEntry {
  id: string;
  kind: "appointment" | "task" | "video" | "evaluation";
  title: string;
  subtitle: string;
  dogName: string;
  timestampMs: number;
  dateLabel: string;
}

export function TutorHistoryView() {
  const { claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;

  const [filterKind, setFilterKind] = React.useState<
    "all" | "appointment" | "task" | "video" | "evaluation"
  >("all");
  const [entries, setEntries] = React.useState<TimelineEntry[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);

  const queryKey = orgId && tutorId ? `${orgId}:${tutorId}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId || !tutorId) return;
    let active = true;

    (async () => {
      const dogsList: DogRecord[] = await fetchDogsByTutor({ orgId, tutorId });
      const dogNames: Record<string, string> = {};
      for (const d of dogsList) dogNames[d.id] = d.name;

      const [appts, tasksPage, videos, evalLists] = await Promise.all([
        fetchAppointmentsList({ orgId, tutorId }),
        fetchTaskAssignmentsPage({ orgId, tutorId, pageSize: 50 }),
        fetchVideoSubmissions({ orgId, tutorId }),
        Promise.all(
          dogsList.map((d) =>
            fetchDogEvaluations({ orgId, dogId: d.id, tutorId })
          )
        ),
      ]);

      if (!active) return;
      const merged: TimelineEntry[] = [];

      for (const a of appts) {
        merged.push({
          id: `appt-${a.id}`,
          kind: "appointment",
          title: `Atendimento ${a.modality === "online" ? "Online" : "Presencial"}`,
          subtitle: `Status: ${a.status}`,
          dogName: dogNames[a.dogId] ?? "Cão",
          timestampMs: a.startAt.toMillis(),
          dateLabel: formatDateTimeRecife(a.startAt),
        });
      }

      for (const t of tasksPage.items) {
        merged.push({
          id: `task-${t.id}`,
          kind: "task",
          title: `Tarefa: ${t.title}`,
          subtitle: `Status: ${t.status}`,
          dogName: dogNames[t.dogId] ?? "Cão",
          timestampMs: (t.submittedAt ?? t.dueAt).toMillis(),
          dateLabel: formatDateTimeRecife(t.submittedAt ?? t.dueAt),
        });
      }

      for (const v of videos) {
        merged.push({
          id: `vid-${v.id}`,
          kind: "video",
          title: `Vídeo: ${v.title}`,
          subtitle:
            v.trainerFeedback || `Status: ${v.status}`,
          dogName: dogNames[v.dogId] ?? "Cão",
          timestampMs: v.createdAt?.toMillis?.() ?? 0,
          dateLabel: formatDateTimeRecife(v.createdAt),
        });
      }

      for (const list of evalLists) {
        for (const ev of list) {
          merged.push({
            id: `eval-${ev.id}`,
            kind: "evaluation",
            title: `Avaliação Comportamental · ${ev.overallScore.toFixed(2)} / 5`,
            subtitle: ev.summary || "Registro comportamental completo",
            dogName: dogNames[ev.dogId] ?? "Cão",
            timestampMs: ev.evaluatedAt.toMillis(),
            dateLabel: formatDateTimeRecife(ev.evaluatedAt),
          });
        }
      }

      merged.sort((a, b) => b.timestampMs - a.timestampMs);
      setEntries(merged);
    })()
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, tutorId]);

  const visible = entries.filter(
    (e) => filterKind === "all" || e.kind === filterKind
  );

  const kindLabel = (kind: TimelineEntry["kind"]) => {
    switch (kind) {
      case "appointment":
        return "Atendimento";
      case "task":
        return "Tarefa";
      case "video":
        return "Vídeo";
      case "evaluation":
        return "Avaliação";
    }
  };

  const kindIcon = (kind: TimelineEntry["kind"]) => {
    switch (kind) {
      case "appointment":
        return CalendarDays;
      case "task":
        return CheckSquare;
      case "video":
        return Video;
      case "evaluation":
        return ClipboardCheck;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Histórico"
        description="Linha do tempo consolidada de atendimentos, tarefas, avaliações e vídeos de acompanhamento."
        breadcrumbs={[
          { label: "Início", href: "/tutor" },
          { label: "Histórico" },
        ]}
      />

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "Todos"],
            ["appointment", "Atendimentos"],
            ["task", "Tarefas"],
            ["video", "Vídeos"],
            ["evaluation", "Avaliações"],
          ] as const
        ).map(([k, label]) => (
          <Button
            key={k}
            type="button"
            size="sm"
            variant={filterKind === k ? "default" : "outline"}
            onClick={() => setFilterKind(k)}
            className="h-9 rounded-xl text-xs"
          >
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={History}
          title="Nenhum evento no histórico ainda"
          description="Atendimentos, tarefas, avaliações comportamentais e vídeos enviados serão consolidados cronologicamente aqui."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((entry) => {
            const Icon = kindIcon(entry.kind);
            return (
              <div
                key={entry.id}
                className="card-surface rounded-2xl p-4 flex items-start gap-3.5"
              >
                <div className="size-10 rounded-xl bg-sage-soft/60 text-primary flex items-center justify-center shrink-0">
                  <Icon className="size-4.5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        {kindLabel(entry.kind)}
                      </Badge>
                      <span className="text-muted-foreground font-medium">
                        {entry.dogName}
                      </span>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {entry.dateLabel}
                    </span>
                  </div>
                  <p className="font-heading text-sm font-semibold text-foreground">
                    {entry.title}
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    {entry.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
