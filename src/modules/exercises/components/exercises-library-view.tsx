"use client";

import * as React from "react";
import type { QueryDocumentSnapshot } from "firebase/firestore";
import {
  Archive,
  ArchiveRestore,
  Clock,
  Dumbbell,
  FolderCog,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ExerciseCategoryDialog } from "@/modules/exercises/components/exercise-category-dialog";
import { ExerciseDetailDialog } from "@/modules/exercises/components/exercise-detail-dialog";
import { ExerciseFormDialog } from "@/modules/exercises/components/exercise-form-dialog";
import {
  fetchExerciseCategories,
  fetchExercisesPage,
  seedStarterExerciseLibrary,
  toggleExerciseActive,
} from "@/modules/exercises/exercises-service";
import type {
  ExerciseCategoryRecord,
  ExerciseDifficulty,
  ExerciseRecord,
} from "@/types/exercises";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

export function ExercisesLibraryView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const isAdmin = mode === "admin";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = React.useState<
    ExerciseDifficulty | "all"
  >("all");
  const [statusFilter, setStatusFilter] = React.useState<"active" | "archived" | "all">(
    isAdmin ? "active" : "active"
  );
  const [searchTerm, setSearchTerm] = React.useState("");

  const [categories, setCategories] = React.useState<ExerciseCategoryRecord[]>([]);
  const [exercises, setExercises] = React.useState<ExerciseRecord[]>([]);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [seedingStatus, setSeedingStatus] = React.useState<string | null>(null);

  const [catDialogOpen, setCatDialogOpen] = React.useState(false);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingExercise, setEditingExercise] = React.useState<ExerciseRecord | null>(null);
  const [detailExercise, setDetailExercise] = React.useState<ExerciseRecord | null>(null);

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId
    ? `${orgId}:${mode}:${categoryFilter}:${refreshTick}`
    : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    (async () => {
      const [cats, exPage] = await Promise.all([
        fetchExerciseCategories(orgId),
        fetchExercisesPage({
          orgId,
          categoryId: categoryFilter !== "all" ? categoryFilter : undefined,
          onlyActive: !isAdmin,
          pageSize: 24,
        }),
      ]);

      if (!active) return;
      setCategories(cats);
      setExercises(exPage.items);
      setLastDoc(exPage.lastDoc);
      setHasMore(exPage.hasMore);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar a biblioteca de exercícios."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, categoryFilter, isAdmin]);

  async function handleLoadMore() {
    if (!orgId || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchExercisesPage({
        orgId,
        categoryId: categoryFilter !== "all" ? categoryFilter : undefined,
        onlyActive: !isAdmin,
        cursor: lastDoc,
        pageSize: 24,
      });
      setExercises((prev) => [...prev, ...next.items]);
      setLastDoc(next.lastDoc);
      setHasMore(next.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar mais exercícios.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSeedStarter() {
    if (!orgId || !user) return;
    setError(null);
    setSeedingStatus("Preparando biblioteca base com vídeos...");
    try {
      await seedStarterExerciseLibrary({
        orgId,
        actorUid: user.uid,
        onProgress: setSeedingStatus,
      });
      reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar comandos iniciais."
      );
    } finally {
      setSeedingStatus(null);
    }
  }

  async function handleToggleArchive(ex: ExerciseRecord) {
    setError(null);
    try {
      await toggleExerciseActive(ex.id, !ex.isActive);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar status.");
    }
  }

  const categoryNameById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) map[c.id] = c.name;
    return map;
  }, [categories]);

  const visibleCategories = categories.filter((c) => isAdmin || c.isActive);

  const filteredExercises = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (!isAdmin && !ex.isActive) return false;
      if (isAdmin && statusFilter === "active" && !ex.isActive) return false;
      if (isAdmin && statusFilter === "archived" && ex.isActive) return false;
      if (difficultyFilter !== "all" && ex.difficulty !== difficultyFilter) {
        return false;
      }
      if (!q) return true;
      const inTitle = ex.title.toLowerCase().includes(q);
      const inSummary = (ex.summary ?? "").toLowerCase().includes(q);
      const inTags = (ex.tags ?? []).some((t) => t.toLowerCase().includes(q));
      return inTitle || inSummary || inTags;
    });
  }, [exercises, searchTerm, difficultyFilter, statusFilter, isAdmin]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Biblioteca de Exercícios" : "Exercícios e Comandos"}
        description={
          isAdmin
            ? "Cadastre comandos com vídeos demonstrativos, passo a passo, duração, cuidados e categorias personalizadas."
            : "Consulte os vídeos demonstrativos e orientações passo a passo recomendados pela JHON DOG TRAINER."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: isAdmin ? "Biblioteca de Exercícios" : "Exercícios" },
        ]}
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatDialogOpen(true)}
                className="h-10 rounded-xl bg-card"
              >
                <FolderCog className="size-4 text-primary" />
                <span>Categorias ({categories.length})</span>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setEditingExercise(null);
                  setFormOpen(true);
                }}
                disabled={visibleCategories.length === 0}
                className="h-10 rounded-xl"
              >
                <Plus className="size-4" />
                <span>Novo exercício</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {/* Banner para importar biblioteca inicial com os 5 vídeos demonstrativos */}
      {isAdmin && !loading && exercises.length === 0 && categoryFilter === "all" && (
        <div className="rounded-2xl border border-primary/25 bg-sage-soft/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Comece com os 5 comandos essenciais ilustrados e em vídeo
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Importa automaticamente as categorias base e os exercícios <strong>Senta</strong>, <strong>Deita</strong>, <strong>Fica</strong>, <strong>Junto</strong> e <strong>Vem</strong> com vídeos demonstrativos e orientações completas.
            </p>
            {seedingStatus && (
              <p className="text-xs font-medium text-primary pt-1">{seedingStatus}</p>
            )}
          </div>
          <Button
            type="button"
            onClick={() => void handleSeedStarter()}
            disabled={Boolean(seedingStatus)}
            className="h-10 rounded-xl shrink-0"
          >
            <Sparkles className="size-4" />
            <span>
              {seedingStatus ? "Importando..." : "Carregar comandos com vídeos"}
            </span>
          </Button>
        </div>
      )}

      {/* Barra de busca + filtros inteligentes */}
      <section className="card-surface rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar exercício por nome, descrição ou tag..."
              className="h-11 pl-10 rounded-xl bg-background"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "beginner", "intermediate", "advanced"] as const).map((level) => (
              <Button
                key={level}
                type="button"
                size="sm"
                variant={difficultyFilter === level ? "default" : "outline"}
                onClick={() => setDifficultyFilter(level)}
                className="h-11 sm:h-11 rounded-xl text-xs"
              >
                {level === "all" ? "Todos os níveis" : DIFFICULTY_LABELS[level]}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={cn(
                "px-3 h-9 rounded-full text-xs font-medium whitespace-nowrap transition-colors border",
                categoryFilter === "all"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-foreground border-border hover:bg-muted"
              )}
            >
              Todas categorias
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={cn(
                  "px-3 h-9 rounded-full text-xs font-medium whitespace-nowrap transition-colors border",
                  categoryFilter === cat.id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-border hover:bg-muted"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5">
              {(["active", "archived", "all"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "px-2.5 h-8 rounded-lg text-[11px] font-medium transition-colors",
                    statusFilter === st
                      ? "bg-sage-soft text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {st === "active" ? "Ativos" : st === "archived" ? "Arquivados" : "Todos"}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : filteredExercises.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="Nenhum exercício encontrado"
          description={
            isAdmin
              ? "Ajuste os filtros ou crie um novo exercício com orientações e vídeo demonstrativo."
              : "Os exercícios publicados pelo adestrador aparecerão aqui com vídeos e passo a passo."
          }
          actionLabel={
            isAdmin && visibleCategories.length > 0 ? "Criar exercício" : undefined
          }
          onAction={
            isAdmin && visibleCategories.length > 0
              ? () => {
                  setEditingExercise(null);
                  setFormOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredExercises.map((ex) => {
              const catName = categoryNameById[ex.categoryId];
              return (
                <article
                  key={ex.id}
                  className="card-surface rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setDetailExercise(ex)}
                      className="group relative block w-full aspect-video bg-muted/40 overflow-hidden text-left"
                    >
                      {ex.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ex.imageUrl}
                          alt={ex.title}
                          className="size-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="size-full flex items-center justify-center bg-sage-soft/35">
                          <Dumbbell className="size-10 text-sage" />
                        </div>
                      )}
                      {ex.videoUrl && (
                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[11px] font-medium text-primary-foreground shadow-sm">
                          <Play className="size-3 fill-current" />
                          <span>Vídeo</span>
                        </span>
                      )}
                      {!ex.isActive && (
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-background/90 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground border border-border">
                          Arquivado
                        </span>
                      )}
                    </button>

                    <div className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {catName && (
                          <Badge variant="secondary" className="rounded-full text-[10px]">
                            {catName}
                          </Badge>
                        )}
                        {ex.difficulty && (
                          <Badge variant="outline" className="rounded-full text-[10px]">
                            {DIFFICULTY_LABELS[ex.difficulty]}
                          </Badge>
                        )}
                        {ex.durationMinutes && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground ml-auto">
                            <Clock className="size-3 text-sage" />
                            <span>{ex.durationMinutes} min</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-heading text-base font-semibold text-foreground leading-snug">
                        {ex.title}
                      </h3>

                      {ex.summary && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {ex.summary}
                        </p>
                      )}

                      {ex.tags && ex.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {ex.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-muted/60 px-2 py-0.5 text-[10px] text-muted-foreground"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-border/70 flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDetailExercise(ex)}
                      className="h-9 rounded-xl text-xs flex-1"
                    >
                      Ver passo a passo
                    </Button>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingExercise(ex);
                            setFormOpen(true);
                          }}
                          className="size-9 rounded-xl"
                          aria-label={`Editar ${ex.title}`}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleToggleArchive(ex)}
                          className="size-9 rounded-xl"
                          aria-label={
                            ex.isActive ? `Arquivar ${ex.title}` : `Reativar ${ex.title}`
                          }
                        >
                          {ex.isActive ? (
                            <Archive className="size-3.5" />
                          ) : (
                            <ArchiveRestore className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    )}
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
                {loadingMore ? "Carregando..." : "Carregar mais exercícios"}
              </Button>
            </div>
          )}
        </div>
      )}

      {isAdmin && orgId && user && (
        <>
          <ExerciseCategoryDialog
            open={catDialogOpen}
            onOpenChange={setCatDialogOpen}
            orgId={orgId}
            actorUid={user.uid}
            categories={categories}
            onChanged={reload}
          />
          <ExerciseFormDialog
            open={formOpen}
            onOpenChange={setFormOpen}
            orgId={orgId}
            actorUid={user.uid}
            categories={categories}
            exercise={editingExercise}
            onSaved={reload}
          />
        </>
      )}

      <ExerciseDetailDialog
        exercise={detailExercise}
        categoryName={
          detailExercise ? categoryNameById[detailExercise.categoryId] : undefined
        }
        open={Boolean(detailExercise)}
        onOpenChange={(next) => {
          if (!next) setDetailExercise(null);
        }}
      />
    </div>
  );
}
