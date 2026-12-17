"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Dog as DogIcon,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife, formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  fetchDogsByTutor,
  fetchTutorById,
  setTutorArchiveStatus,
} from "@/modules/crm/crm-service";
import {
  DogStatusBadge,
  getDogSexLabel,
  getDogSizeLabel,
  TutorStatusBadge,
} from "@/modules/crm/components/status-badges";
import { TutorFormDialog } from "@/modules/crm/components/tutor-form-dialog";
import { TutorAccessDialog } from "@/modules/crm/components/tutor-access-dialog";
import { TutorDeleteDialog } from "@/modules/crm/components/tutor-delete-dialog";
import { DogFormDialog } from "@/modules/crm/components/dog-form-dialog";
import type { DogRecord, TutorRecord } from "@/types/crm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function TutorDetailView({ tutorId }: { tutorId: string }) {
  const router = useRouter();
  const { user, claims } = useAuth();
  const orgId = claims.orgId;

  const [tutor, setTutor] = React.useState<TutorRecord | null>(null);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [editOpen, setEditOpen] = React.useState(false);
  const [accessOpen, setAccessOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [dogDialogOpen, setDogDialogOpen] = React.useState(false);

  const queryKey = orgId ? `${orgId}:${tutorId}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    Promise.all([
      fetchTutorById(tutorId),
      fetchDogsByTutor({ orgId, tutorId }),
    ])
      .then(([tutorData, dogList]) => {
        if (!active) return;
        setTutor(tutorData);
        setDogs(dogList);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar perfil do tutor.");
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, tutorId]);

  async function handleToggleArchive() {
    if (!tutor) return;
    try {
      await setTutorArchiveStatus(tutor.id, tutor.status !== "archived");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar status.");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (!tutor) {
    return (
      <EmptyState
        icon={Mail}
        title="Tutor não encontrado"
        description={error ?? "O registro solicitado não existe ou pertence a outra organização."}
        actionLabel="Voltar para Clientes"
        actionHref="/admin/clientes"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tutor.name}
        description={`Cadastrado em ${formatDateRecife(tutor.createdAt)} · Atualizado em ${formatDateTimeRecife(tutor.updatedAt)}`}
        breadcrumbs={[
          { label: "Painel Geral", href: "/admin" },
          { label: "Clientes", href: "/admin/clientes" },
          { label: tutor.name },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!tutor.userId && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setAccessOpen(true)}
                className="h-10 rounded-xl bg-card"
              >
                <KeyRound className="size-4 text-primary" />
                <span>Criar acesso</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(true)}
              className="h-10 rounded-xl bg-card"
            >
              <Pencil className="size-4" />
              <span>Editar</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleToggleArchive()}
              className="h-10 rounded-xl bg-card"
            >
              {tutor.status === "archived" ? (
                <>
                  <ArchiveRestore className="size-4" />
                  <span>Reativar</span>
                </>
              ) : (
                <>
                  <Archive className="size-4" />
                  <span>Arquivar</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="h-10 rounded-xl border-destructive/30 bg-card text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" />
              <span>Excluir</span>
            </Button>
            <Button
              type="button"
              onClick={() => setDogDialogOpen(true)}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>Vincular novo cão</span>
            </Button>
          </div>
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-5 card-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold">Informações do tutor</h2>
            <TutorStatusBadge status={tutor.status} />
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2.5 text-foreground">
              <Phone className="size-4 text-sage shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">WhatsApp / Telefone</p>
                <p className="font-medium">
                  {tutor.whatsapp || tutor.phone || "Não informado"}
                  {tutor.whatsapp && tutor.phone && tutor.whatsapp !== tutor.phone
                    ? ` · ${tutor.phone}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-foreground">
              <Mail className="size-4 text-sage shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">E-mail</p>
                <p className="font-medium truncate">{tutor.email || "Não informado"}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-foreground">
              <MapPin className="size-4 text-sage shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Endereço</p>
                <p className="font-medium">
                  {tutor.address || "Não informado"}
                  {tutor.city ? ` · ${tutor.city}${tutor.state ? `/${tutor.state}` : ""}` : ""}
                  {tutor.zipCode ? ` · CEP ${tutor.zipCode}` : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/70 text-xs">
            <div>
              <p className="text-muted-foreground">CPF</p>
              <p className="font-medium text-foreground mt-0.5">
                {tutor.documentNumber || "Não informado"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Emergência</p>
              <p className="font-medium text-foreground mt-0.5">
                {tutor.emergencyContact || "Não informado"}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-border/70 space-y-1.5">
            <p className="text-xs text-muted-foreground">Acesso individual à área do tutor</p>
            {tutor.userId ? (
              <Badge className="rounded-full bg-sage-soft text-primary border border-primary/20 gap-1.5">
                <ShieldCheck className="size-3.5" />
                <span>Ativo e vinculado</span>
              </Badge>
            ) : (
              <p className="text-xs text-muted-foreground">
                Este tutor ainda não possui login habilitado.
              </p>
            )}
          </div>

          {tutor.notes && (
            <div className="pt-3 border-t border-border/70 space-y-1">
              <p className="text-xs text-muted-foreground">Observações</p>
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                {tutor.notes}
              </p>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-5">
          <div className="card-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-semibold">
                  Cães vinculados ({dogs.length})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Acesse o prontuário individual completo de cada animal.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDogDialogOpen(true)}
                className="h-9 rounded-xl"
              >
                <Plus className="size-3.5" />
                <span>Adicionar</span>
              </Button>
            </div>

            {dogs.length === 0 ? (
              <EmptyState
                icon={DogIcon}
                compact
                title="Nenhum cão vinculado a este tutor"
                description="Cadastre o primeiro cão para iniciar o prontuário digital."
                actionLabel="Cadastrar cão"
                onAction={() => setDogDialogOpen(true)}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {dogs.map((dog) => (
                  <Link
                    key={dog.id}
                    href={`/admin/caes/${dog.id}`}
                    className="group flex items-center gap-3.5 rounded-xl border border-border bg-background/70 p-3.5 hover:border-primary/30 hover:bg-sage-soft/35 transition-colors"
                  >
                    <div className="size-14 rounded-xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
                      {dog.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={dog.photoUrl}
                          alt={dog.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <DogIcon className="size-6 text-sage" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-heading text-sm font-semibold text-foreground truncate">
                          {dog.name}
                        </p>
                        <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary shrink-0" />
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {dog.breed || "Raça não informada"} · {getDogSizeLabel(dog.size)} ·{" "}
                        {getDogSexLabel(dog.sex)}
                      </p>
                      <DogStatusBadge status={dog.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface rounded-2xl p-5 space-y-2">
            <h2 className="font-heading text-base font-semibold">Histórico do cliente</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Registro inicial criado em {formatDateTimeRecife(tutor.createdAt)}. Planos, tarefas,
              avaliações e atendimentos deste tutor aparecerão automaticamente nesta linha do tempo
              conforme os módulos forem ativados.
            </p>
          </div>
        </section>
      </div>

      {orgId && user && (
        <>
          <TutorFormDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            orgId={orgId}
            actorUid={user.uid}
            tutor={tutor}
            onSaved={reload}
          />
          <DogFormDialog
            open={dogDialogOpen}
            onOpenChange={setDogDialogOpen}
            orgId={orgId}
            actorUid={user.uid}
            tutors={[tutor]}
            defaultTutorId={tutor.id}
            onSaved={reload}
          />
        </>
      )}

      <TutorAccessDialog
        open={accessOpen}
        onOpenChange={setAccessOpen}
        tutor={tutor}
        onCreated={reload}
      />

      <TutorDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        tutor={tutor}
        onDeleted={() => router.push("/admin/clientes")}
      />
    </div>
  );
}
