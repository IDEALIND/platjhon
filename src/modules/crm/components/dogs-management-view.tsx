"use client";

import * as React from "react";
import Link from "next/link";
import type { QueryDocumentSnapshot } from "firebase/firestore";
import {
  ChevronRight,
  Dog as DogIcon,
  Loader2,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import {
  fetchDogsPage,
  fetchTutorsDirectory,
} from "@/modules/crm/crm-service";
import {
  DogStatusBadge,
  getDogSexLabel,
  getDogSizeLabel,
} from "@/modules/crm/components/status-badges";
import { DogFormDialog } from "@/modules/crm/components/dog-form-dialog";
import type { DogRecord, DogStatus, TutorRecord } from "@/types/crm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "cn";

const STATUS_TABS: { value: DogStatus | "all"; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Em treinamento" },
  { value: "paused", label: "Pausados" },
  { value: "completed", label: "Concluídos" },
  { value: "archived", label: "Arquivados" },
];

export function DogsManagementView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;

  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<DogStatus | "all">("all");
  const [searchTerm, setSearchTerm] = React.useState("");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingDog, setEditingDog] = React.useState<DogRecord | null>(null);

  const queryKey = orgId ? `${orgId}:${statusFilter}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  const tutorNamesMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const tutor of tutors) {
      map.set(tutor.id, tutor.name);
    }
    return map;
  }, [tutors]);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    Promise.all([
      fetchDogsPage({ orgId, statusFilter, pageSize: 12 }),
      fetchTutorsDirectory(orgId),
    ])
      .then(([page, tutorList]) => {
        if (!active) return;
        setDogs(page.items);
        setLastDoc(page.lastDoc);
        setHasMore(page.hasMore);
        setTutors(tutorList);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar cães.");
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, statusFilter]);

  async function handleLoadMore() {
    if (!orgId || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchDogsPage({
        orgId,
        statusFilter,
        cursor: lastDoc,
        pageSize: 12,
      });
      setDogs((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar mais cães.");
    } finally {
      setLoadingMore(false);
    }
  }

  const filteredDogs = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return dogs;
    return dogs.filter((d) => {
      const tutorName = tutorNamesMap.get(d.tutorId)?.toLowerCase() ?? "";
      return (
        d.name.toLowerCase().includes(q) ||
        (d.breed ?? "").toLowerCase().includes(q) ||
        tutorName.includes(q)
      );
    });
  }, [dogs, searchTerm, tutorNamesMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cães & Prontuários"
        description="Cadastre animais, vincule aos tutores e gerencie prontuários digitais completos."
        breadcrumbs={[{ label: "Painel Geral", href: "/admin" }, { label: "Cães" }]}
        actions={
          <Button
            type="button"
            disabled={tutors.length === 0}
            onClick={() => {
              setEditingDog(null);
              setFormOpen(true);
            }}
            className="h-10 px-4 rounded-xl"
          >
            <Plus className="size-4" />
            <span>Novo cão</span>
          </Button>
        }
      />

      {tutors.length === 0 && !loading && (
        <Alert className="rounded-xl border-primary/20 bg-sage-soft/65">
          <AlertDescription className="text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>Para cadastrar um cão, primeiro cadastre o tutor responsável.</span>
            <Button variant="outline" size="sm" className="h-8 rounded-lg bg-card" render={<Link href="/admin/clientes" />}>
              Ir para Clientes
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="card-surface rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome do cão, raça ou tutor..."
              className="pl-9 h-10 bg-background/60"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  "min-h-9 rounded-lg px-3 text-xs font-medium transition-colors",
                  statusFilter === tab.value
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="card-surface rounded-xl p-5 space-y-3">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : filteredDogs.length === 0 ? (
        <EmptyState
          icon={DogIcon}
          title={
            searchTerm.trim()
              ? "Nenhum cão encontrado para este filtro"
              : "Nenhum cão cadastrado ainda"
          }
          description={
            tutors.length === 0
              ? "Cadastre um tutor em Clientes antes de adicionar o primeiro cão."
              : "Cadastre um cão para iniciar o prontuário comportamental e de saúde."
          }
          actionLabel={
            tutors.length > 0 && !searchTerm.trim() ? "Cadastrar primeiro cão" : undefined
          }
          onAction={
            tutors.length > 0 && !searchTerm.trim()
              ? () => {
                  setEditingDog(null);
                  setFormOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <>
          <div className="hidden md:block card-surface rounded-xl overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/45">
                <TableRow>
                  <TableHead>Cão</TableHead>
                  <TableHead>Tutor responsável</TableHead>
                  <TableHead>Porte / Sexo</TableHead>
                  <TableHead>Objetivos</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Prontuário</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDogs.map((dog) => {
                  const tutorName = tutorNamesMap.get(dog.tutorId) ?? "Tutor";
                  return (
                    <TableRow key={dog.id}>
                      <TableCell>
                        <Link
                          href={`/admin/caes/${dog.id}`}
                          className="flex items-center gap-3 group"
                        >
                          <div className="size-10 rounded-xl border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                            {dog.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={dog.photoUrl}
                                alt={dog.name}
                                className="size-full object-cover"
                              />
                            ) : (
                              <DogIcon className="size-4.5 text-sage" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                              {dog.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {dog.breed || "Raça não informada"}
                            </p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/clientes/${dog.tutorId}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          {tutorName}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {getDogSizeLabel(dog.size)} · {getDogSexLabel(dog.sex)}
                        {dog.weightKg ? ` · ${dog.weightKg} kg` : ""}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[220px] truncate">
                        {dog.behaviorGoals?.length
                          ? dog.behaviorGoals.join(", ")
                          : "Sem objetivos registrados"}
                      </TableCell>
                      <TableCell>
                        <DogStatusBadge status={dog.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Editar ${dog.name}`}
                            onClick={() => {
                              setEditingDog(dog);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-primary"
                            render={<Link href={`/admin/caes/${dog.id}`} />}
                          >
                            <span>Prontuário</span>
                            <ChevronRight className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden space-y-3">
            {filteredDogs.map((dog) => {
              const tutorName = tutorNamesMap.get(dog.tutorId) ?? "Tutor";
              return (
                <div key={dog.id} className="card-surface rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="size-12 rounded-xl border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                      {dog.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={dog.photoUrl}
                          alt={dog.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <DogIcon className="size-5 text-sage" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/admin/caes/${dog.id}`}
                          className="font-heading text-base font-semibold text-foreground truncate"
                        >
                          {dog.name}
                        </Link>
                        <DogStatusBadge status={dog.status} />
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {dog.breed || "Raça não informada"} · Tutor: {tutorName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-border/60">
                    <Button
                      size="sm"
                      className="h-9 flex-1 rounded-xl"
                      render={<Link href={`/admin/caes/${dog.id}`} />}
                    >
                      Abrir prontuário
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-xl"
                      aria-label={`Editar ${dog.name}`}
                      onClick={() => {
                        setEditingDog(dog);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="h-10 px-6 rounded-xl bg-card"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Carregando...</span>
                  </>
                ) : (
                  "Carregar mais cães"
                )}
              </Button>
            </div>
          )}
        </>
      )}

      {orgId && user && tutors.length > 0 && (
        <DogFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          orgId={orgId}
          actorUid={user.uid}
          tutors={tutors}
          dog={editingDog}
          onSaved={reload}
        />
      )}
    </div>
  );
}
