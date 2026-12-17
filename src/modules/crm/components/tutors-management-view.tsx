"use client";

import * as React from "react";
import Link from "next/link";
import type { QueryDocumentSnapshot } from "firebase/firestore";
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  fetchTutorsPage,
  setTutorArchiveStatus,
} from "@/modules/crm/crm-service";
import { TutorStatusBadge } from "@/modules/crm/components/status-badges";
import { TutorFormDialog } from "@/modules/crm/components/tutor-form-dialog";
import { TutorAccessDialog } from "@/modules/crm/components/tutor-access-dialog";
import { TutorDeleteDialog } from "@/modules/crm/components/tutor-delete-dialog";
import type { TutorRecord, TutorStatus } from "@/types/crm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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

const STATUS_TABS: { value: TutorStatus | "all"; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Ativos" },
  { value: "invited", label: "Aguardando acesso" },
  { value: "inactive", label: "Inativos" },
  { value: "archived", label: "Arquivados" },
];

export function TutorsManagementView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;

  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [lastDoc, setLastDoc] = React.useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<TutorStatus | "all">("all");
  const [searchTerm, setSearchTerm] = React.useState("");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTutor, setEditingTutor] = React.useState<TutorRecord | null>(null);
  const [accessTutor, setAccessTutor] = React.useState<TutorRecord | null>(null);
  const [deleteTutor, setDeleteTutor] = React.useState<TutorRecord | null>(null);

  const queryKey = orgId ? `${orgId}:${statusFilter}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    fetchTutorsPage({
      orgId,
      statusFilter,
      pageSize: 12,
    })
      .then((page) => {
        if (!active) return;
        setTutors(page.items);
        setLastDoc(page.lastDoc);
        setHasMore(page.hasMore);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao consultar tutores.");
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
      const page = await fetchTutorsPage({
        orgId,
        statusFilter,
        cursor: lastDoc,
        pageSize: 12,
      });
      setTutors((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar mais tutores.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleToggleArchive(tutor: TutorRecord) {
    try {
      await setTutorArchiveStatus(tutor.id, tutor.status !== "archived");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar status do tutor.");
    }
  }

  const filteredTutors = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tutors;
    return tutors.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.email ?? "").toLowerCase().includes(q) ||
        (t.whatsapp ?? "").toLowerCase().includes(q) ||
        (t.phone ?? "").toLowerCase().includes(q) ||
        (t.city ?? "").toLowerCase().includes(q)
    );
  }, [tutors, searchTerm]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes (Tutores)"
        description="Gerencie tutores, histórico de atendimento, cães vinculados e liberação de acesso individual."
        breadcrumbs={[{ label: "Painel Geral", href: "/admin" }, { label: "Clientes" }]}
        actions={
          <Button
            type="button"
            onClick={() => {
              setEditingTutor(null);
              setFormOpen(true);
            }}
            className="h-10 px-4 rounded-xl"
          >
            <UserPlus className="size-4" />
            <span>Novo tutor</span>
          </Button>
        }
      />

      <div className="card-surface rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, e-mail, WhatsApp ou cidade..."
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
          <Skeleton className="h-14 w-full rounded-lg" />
          <Skeleton className="h-14 w-full rounded-lg" />
        </div>
      ) : filteredTutors.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            searchTerm.trim()
              ? "Nenhum tutor encontrado para este filtro"
              : "Nenhum tutor cadastrado ainda"
          }
          description={
            searchTerm.trim()
              ? "Tente ajustar o termo de busca ou o filtro de status."
              : "Cadastre seu primeiro cliente para vincular cães e acompanhar o treinamento."
          }
          actionLabel={searchTerm.trim() ? undefined : "Cadastrar primeiro tutor"}
          onAction={
            searchTerm.trim()
              ? undefined
              : () => {
                  setEditingTutor(null);
                  setFormOpen(true);
                }
          }
        />
      ) : (
        <>
          <div className="hidden md:block card-surface rounded-xl overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/45">
                <TableRow>
                  <TableHead>Tutor</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Acesso Portal</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTutors.map((tutor) => (
                  <TableRow key={tutor.id}>
                    <TableCell>
                      <Link
                        href={`/admin/clientes/${tutor.id}`}
                        className="font-medium text-foreground hover:text-primary transition-colors block"
                      >
                        {tutor.name}
                      </Link>
                      {tutor.city && (
                        <span className="text-xs text-muted-foreground">
                          {tutor.city}
                          {tutor.state ? ` · ${tutor.state}` : ""}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground space-y-0.5">
                      {tutor.whatsapp && <div className="text-foreground">{tutor.whatsapp}</div>}
                      {tutor.email && <div className="truncate max-w-[200px]">{tutor.email}</div>}
                    </TableCell>
                    <TableCell>
                      {tutor.userId ? (
                        <Badge
                          variant="outline"
                          className="rounded-full bg-sage-soft/70 border-primary/20 text-primary gap-1 text-[11px]"
                        >
                          <ShieldCheck className="size-3" />
                          <span>Liberado</span>
                        </Badge>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAccessTutor(tutor)}
                          className="h-8 rounded-lg text-xs"
                        >
                          <KeyRound className="size-3.5" />
                          <span>Criar acesso</span>
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateRecife(tutor.createdAt)}
                    </TableCell>
                    <TableCell>
                      <TutorStatusBadge status={tutor.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Editar ${tutor.name}`}
                          onClick={() => {
                            setEditingTutor(tutor);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={
                            tutor.status === "archived"
                              ? `Reativar ${tutor.name}`
                              : `Arquivar ${tutor.name}`
                          }
                          onClick={() => void handleToggleArchive(tutor)}
                        >
                          {tutor.status === "archived" ? (
                            <ArchiveRestore className="size-3.5" />
                          ) : (
                            <Archive className="size-3.5" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Excluir ${tutor.name}`}
                          onClick={() => setDeleteTutor(tutor)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-primary"
                          render={<Link href={`/admin/clientes/${tutor.id}`} />}
                        >
                          <span>Perfil</span>
                          <ChevronRight className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden space-y-3">
            {filteredTutors.map((tutor) => (
              <div key={tutor.id} className="card-surface rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/clientes/${tutor.id}`}
                      className="font-heading text-base font-semibold text-foreground hover:text-primary block truncate"
                    >
                      {tutor.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      Cadastro: {formatDateRecife(tutor.createdAt)}
                    </p>
                  </div>
                  <TutorStatusBadge status={tutor.status} />
                </div>

                <div className="space-y-1 text-xs text-muted-foreground">
                  {tutor.whatsapp && (
                    <div className="flex items-center gap-2 text-foreground">
                      <Phone className="size-3.5 text-sage shrink-0" />
                      <span>{tutor.whatsapp}</span>
                    </div>
                  )}
                  {tutor.email && (
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="size-3.5 text-sage shrink-0" />
                      <span className="truncate">{tutor.email}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                  <Button
                    variant="default"
                    size="sm"
                    className="h-9 flex-1 rounded-xl"
                    render={<Link href={`/admin/clientes/${tutor.id}`} />}
                  >
                    Abrir perfil
                  </Button>
                  {!tutor.userId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAccessTutor(tutor)}
                      className="h-9 rounded-xl"
                    >
                      <KeyRound className="size-3.5" />
                      <span>Acesso</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-xl"
                    aria-label={`Editar ${tutor.name}`}
                    onClick={() => {
                      setEditingTutor(tutor);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Excluir ${tutor.name}`}
                    onClick={() => setDeleteTutor(tutor)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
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
                  <>
                    <Plus className="size-4" />
                    <span>Carregar mais tutores</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </>
      )}

      {orgId && user && (
        <TutorFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          orgId={orgId}
          actorUid={user.uid}
          tutor={editingTutor}
          onSaved={reload}
        />
      )}

      <TutorAccessDialog
        open={Boolean(accessTutor)}
        onOpenChange={(open) => {
          if (!open) setAccessTutor(null);
        }}
        tutor={accessTutor}
        onCreated={reload}
      />

      <TutorDeleteDialog
        open={Boolean(deleteTutor)}
        onOpenChange={(open) => {
          if (!open) setDeleteTutor(null);
        }}
        tutor={deleteTutor}
        onDeleted={reload}
      />
    </div>
  );
}
