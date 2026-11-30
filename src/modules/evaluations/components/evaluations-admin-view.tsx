"use client";

import * as React from "react";
import Link from "next/link";
import type { QueryDocumentSnapshot } from "firebase/firestore";
import {
  ArrowRight,
  ClipboardCheck,
  Dog as DogIcon,
  FileVideo,
  Image as ImageIcon,
  Plus,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import { fetchDogsPage, fetchTutorsPage } from "@/modules/crm/crm-service";
import { CriteriaManagerDialog } from "@/modules/evaluations/components/criteria-manager-dialog";
import { EvaluationFormDialog } from "@/modules/evaluations/components/evaluation-form-dialog";
import { EvaluationHistoryPanel } from "@/modules/evaluations/components/evaluation-history-panel";
import {
  fetchDogEvaluations,
  fetchEvaluationCriteria,
  fetchEvaluationTemplates,
  fetchEvaluationsPage,
  seedDefaultEvaluationCriteria,
} from "@/modules/evaluations/evaluations-service";
import type { DogRecord } from "@/types/crm";
import type {
  BehavioralEvaluationRecord,
  EvaluationCriterionRecord,
  EvaluationTemplateRecord,
} from "@/types/evaluations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

export function EvaluationsAdminView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [dogFilter, setDogFilter] = React.useState<string>("all");
  const [criteriaDialogOpen, setCriteriaDialogOpen] = React.useState(false);
  const [evalDialogOpen, setEvalDialogOpen] = React.useState(false);

  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [tutorsById, setTutorsById] = React.useState<Record<string, string>>({});
  const [criteria, setCriteria] = React.useState<EvaluationCriterionRecord[]>([]);
  const [templates, setTemplates] = React.useState<EvaluationTemplateRecord[]>([]);
  const [evaluations, setEvaluations] = React.useState<BehavioralEvaluationRecord[]>([]);
  const [dogHistoryEvaluations, setDogHistoryEvaluations] = React.useState<
    BehavioralEvaluationRecord[]
  >([]);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [seedingDefaults, setSeedingDefaults] = React.useState(false);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId ? `${orgId}:${dogFilter}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    (async () => {
      const [dogsRes, tutorsRes, criteriaRes, templatesRes, evalsRes, selectedDogHistory] =
        await Promise.all([
          fetchDogsPage({ orgId, pageSize: 100 }),
          fetchTutorsPage({ orgId, pageSize: 100 }),
          fetchEvaluationCriteria(orgId),
          fetchEvaluationTemplates(orgId),
          fetchEvaluationsPage({
            orgId,
            dogIdFilter: dogFilter !== "all" ? dogFilter : undefined,
            pageSize: 12,
          }),
          dogFilter !== "all"
            ? fetchDogEvaluations({ orgId, dogId: dogFilter })
            : Promise.resolve<BehavioralEvaluationRecord[]>([]),
        ]);

      if (!active) return;

      const tutorMap: Record<string, string> = {};
      for (const t of tutorsRes.items) {
        tutorMap[t.id] = t.name;
      }

      setDogs(dogsRes.items);
      setTutorsById(tutorMap);
      setCriteria(criteriaRes);
      setTemplates(templatesRes);
      setEvaluations(evalsRes.items);
      setLastDoc(evalsRes.lastDoc);
      setHasMore(evalsRes.hasMore);
      setDogHistoryEvaluations(selectedDogHistory);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as avaliações comportamentais."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, dogFilter]);

  async function handleLoadMore() {
    if (!orgId || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchEvaluationsPage({
        orgId,
        dogIdFilter: dogFilter !== "all" ? dogFilter : undefined,
        cursor: lastDoc,
        pageSize: 12,
      });
      setEvaluations((prev) => [...prev, ...next.items]);
      setLastDoc(next.lastDoc);
      setHasMore(next.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar mais avaliações.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSeedDefaultsQuick() {
    if (!orgId || !user) return;
    setSeedingDefaults(true);
    setError(null);
    try {
      await seedDefaultEvaluationCriteria({ orgId, actorUid: user.uid });
      reload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao gerar os 10 critérios padrão."
      );
    } finally {
      setSeedingDefaults(false);
    }
  }

  const dogsById = React.useMemo(() => {
    const map: Record<string, DogRecord> = {};
    for (const d of dogs) {
      map[d.id] = d;
    }
    return map;
  }, [dogs]);

  const activeCriteriaCount = criteria.filter((c) => c.isActive).length;
  const activeDogsCount = dogs.filter((d) => d.status === "active").length;
  const displayedEvaluations =
    dogFilter !== "all" ? dogHistoryEvaluations : evaluations;
  const averageOverallScore =
    displayedEvaluations.length > 0
      ? (
          displayedEvaluations.reduce((acc, ev) => acc + ev.overallScore, 0) /
          displayedEvaluations.length
        ).toFixed(2)
      : "—";

  const selectedDog = dogFilter !== "all" ? dogsById[dogFilter] : undefined;
  const selectedDogFilterLabel =
    dogFilter === "all"
      ? "Todos os cães avaliados"
      : selectedDog
      ? `${selectedDog.name}${
          tutorsById[selectedDog.tutorId] ? ` · ${tutorsById[selectedDog.tutorId]}` : ""
        }`
      : "Cão selecionado";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Avaliações Comportamentais"
        description="Aplique notas de 1 a 5 por critério, anexe evidências privadas e acompanhe a evolução histórica de cada cão."
        breadcrumbs={[
          { label: "Painel Geral", href: "/admin" },
          { label: "Avaliações Comportamentais" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCriteriaDialogOpen(true)}
              className="h-10 rounded-xl bg-card"
            >
              <SlidersHorizontal className="size-4 text-primary" />
              <span>Critérios & Modelos</span>
            </Button>
            <Button
              type="button"
              onClick={() => setEvalDialogOpen(true)}
              disabled={dogs.length === 0}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>Nova avaliação</span>
            </Button>
          </div>
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {/* Indicadores reais do módulo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Média das avaliações
          </p>
          <p className="font-heading text-2xl font-semibold text-primary mt-1 tabular-nums">
            {averageOverallScore === "—" ? "—" : `${averageOverallScore} / 5`}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            {dogFilter === "all" ? "Registros exibidos" : "Registros do cão"}
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {displayedEvaluations.length}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Critérios ativos
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {activeCriteriaCount}
          </p>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
            Cães ativos
          </p>
          <p className="font-heading text-2xl font-semibold text-foreground mt-1 tabular-nums">
            {activeDogsCount}
          </p>
        </div>
      </div>

      {/* Filtro inteligente por cão */}
      <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 w-full sm:max-w-md">
          <Label htmlFor="eval-dog-filter" className="text-xs font-medium">
            Filtrar histórico e gráficos por cão
          </Label>
          <Select
            value={dogFilter}
            onValueChange={(next) => {
              if (next) setDogFilter(next);
            }}
          >
            <SelectTrigger id="eval-dog-filter" className="h-11 rounded-xl bg-background">
              <SelectValue>{selectedDogFilterLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os cães avaliados</SelectItem>
              {dogs.map((dog) => (
                <SelectItem key={dog.id} value={dog.id}>
                  {dog.name}
                  {tutorsById[dog.tutorId] ? ` · ${tutorsById[dog.tutorId]}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDog && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDogFilter("all")}
                className="h-10 rounded-xl"
              >
                Ver todos
              </Button>
              <Link
                href={`/admin/caes/${selectedDog.id}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                <span>Abrir prontuário</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Banner para seed dos 10 critérios se a organização ainda não gerou */}
      {!loading && criteria.length === 0 && (
        <div className="rounded-2xl border border-primary/25 bg-sage-soft/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Inicialize os 10 critérios comportamentais padrão
            </p>
            <p className="text-xs text-muted-foreground">
              Obediência, Socialização, Ansiedade, Reatividade, Agressividade, Passeios, Resposta aos comandos, Interação com pessoas/cães e Controle de impulsos.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => void handleSeedDefaultsQuick()}
            disabled={seedingDefaults}
            className="h-10 rounded-xl shrink-0"
          >
            <Sparkles className="size-4" />
            <span>{seedingDefaults ? "Gerando..." : "Gerar 10 critérios padrão"}</span>
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : dogs.length === 0 ? (
        <EmptyState
          icon={DogIcon}
          title="Nenhum cão cadastrado ainda"
          description="Cadastre um tutor e vincule ao menos um cão antes de registrar avaliações comportamentais."
          actionLabel="Gerenciar cães"
          actionHref="/admin/caes"
        />
      ) : dogFilter !== "all" ? (
        <EvaluationHistoryPanel
          evaluations={dogHistoryEvaluations}
          dogName={selectedDog?.name}
          canCreate
          onCreateClick={() => setEvalDialogOpen(true)}
        />
      ) : evaluations.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhuma avaliação comportamental registrada"
          description="Registre a primeira avaliação com notas de 1 a 5, comentários e anexos para iniciar o acompanhamento evolutivo."
          actionLabel="Registrar primeira avaliação"
          onAction={() => setEvalDialogOpen(true)}
        />
      ) : (
        <section className="space-y-3.5">
          <div className="grid gap-3.5 lg:grid-cols-2">
            {evaluations.map((ev) => {
              const dog = dogsById[ev.dogId];
              const tutorName = tutorsById[ev.tutorId];
              const topScores = ev.scores.slice(0, 4);
              const imageCount =
                ev.attachments?.filter((a) => a.mediaType === "image").length ?? 0;
              const videoCount =
                ev.attachments?.filter((a) => a.mediaType === "video").length ?? 0;

              return (
                <article
                  key={ev.id}
                  className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/caes/${ev.dogId}`}
                            className="font-heading text-base font-semibold text-foreground hover:text-primary hover:underline truncate"
                          >
                            {dog?.name ?? "Cão"}
                          </Link>
                          <Badge className="rounded-full bg-primary text-primary-foreground font-mono text-xs">
                            {ev.overallScore.toFixed(2)} / 5
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {tutorName ? `Tutor: ${tutorName} · ` : ""}
                          {formatDateRecife(ev.evaluatedAt)}
                          {ev.templateName ? ` · ${ev.templateName}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {topScores.map((s) => (
                        <div
                          key={s.criterionId}
                          className="rounded-xl border border-border/80 bg-background/60 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate text-foreground">
                            {s.criterionName || s.criterionId}
                          </span>
                          <span className="font-mono font-semibold text-primary shrink-0">
                            {s.score}/5
                          </span>
                        </div>
                      ))}
                    </div>

                    {ev.scores.length > 4 && (
                      <p className="text-[11px] text-muted-foreground">
                        +{ev.scores.length - 4} critérios avaliados neste registro
                      </p>
                    )}

                    {ev.summary && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {ev.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/70">
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      {imageCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="size-3.5 text-sage" />
                          <span>{imageCount} foto(s)</span>
                        </span>
                      )}
                      {videoCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <FileVideo className="size-3.5 text-sage" />
                          <span>{videoCount} vídeo(s)</span>
                        </span>
                      )}
                      {imageCount === 0 && videoCount === 0 && (
                        <span>Sem anexos</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDogFilter(ev.dogId)}
                        className="h-8 rounded-lg text-xs"
                      >
                        Gráficos e comparativo
                      </Button>
                      <Link
                        href={`/admin/caes/${ev.dogId}`}
                        className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-primary hover:bg-sage-soft/50 transition-colors"
                      >
                        Prontuário
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="h-10 rounded-xl"
              >
                {loadingMore ? "Carregando..." : "Carregar mais avaliações"}
              </Button>
            </div>
          )}
        </section>
      )}

      {orgId && user && (
        <>
          <CriteriaManagerDialog
            open={criteriaDialogOpen}
            onOpenChange={setCriteriaDialogOpen}
            orgId={orgId}
            actorUid={user.uid}
            criteria={criteria}
            templates={templates}
            onChanged={reload}
          />
          <EvaluationFormDialog
            open={evalDialogOpen}
            onOpenChange={setEvalDialogOpen}
            orgId={orgId}
            actorUid={user.uid}
            evaluatorName={user.displayName ?? user.email ?? null}
            dogs={dogs}
            defaultDogId={dogFilter !== "all" ? dogFilter : undefined}
            criteria={criteria}
            templates={templates}
            onSaved={reload}
            onCriteriaSeeded={reload}
          />
        </>
      )}
    </div>
  );
}
