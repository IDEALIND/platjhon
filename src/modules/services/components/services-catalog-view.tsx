"use client";

import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  CheckCircle2,
  Clock,
  Laptop,
  MapPin,
  Pencil,
  Plus,
  Send,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  fetchDogsByTutor,
  fetchDogsPage,
  fetchTutorsPage,
} from "@/modules/crm/crm-service";
import { ServiceFormDialog } from "@/modules/services/components/service-form-dialog";
import { ServiceRequestDialog } from "@/modules/services/components/service-request-dialog";
import {
  fetchServiceAssignments,
  fetchServices,
  toggleServiceActive,
  updateServiceAssignmentStatusByStaff,
} from "@/modules/services/services-catalog-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type {
  ServiceAssignmentRecord,
  ServiceAssignmentStatus,
  ServiceModality,
  ServiceRecord,
} from "@/types/tasks-services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MODALITY_LABELS: Record<ServiceModality, string> = {
  in_person: "Presencial",
  online: "Online",
  hybrid: "Presencial / Online",
};

const ASSIGNMENT_STATUS_LABELS: Record<ServiceAssignmentStatus, string> = {
  requested: "Solicitado",
  approved: "Aprovado",
  active: "Em atendimento",
  completed: "Concluído",
  rejected: "Recusado",
  cancelled: "Cancelado",
};

function formatPriceReference(cents?: number | null): string | null {
  if (cents == null) return null;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function ServicesCatalogView({ mode }: { mode: "admin" | "tutor" }) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId ?? null;
  const isAdmin = mode === "admin";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [modalityFilter, setModalityFilter] = React.useState<ServiceModality | "all">(
    "all"
  );
  const [services, setServices] = React.useState<ServiceRecord[]>([]);
  const [assignments, setAssignments] = React.useState<ServiceAssignmentRecord[]>([]);
  const [tutors, setTutors] = React.useState<TutorRecord[]>([]);
  const [dogs, setDogs] = React.useState<DogRecord[]>([]);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingService, setEditingService] = React.useState<ServiceRecord | null>(
    null
  );
  const [requestService, setRequestService] = React.useState<ServiceRecord | null>(
    null
  );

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
      const [svcList, assignList, tutorsRes, dogsList] = await Promise.all([
        fetchServices({ orgId, onlyActive: !isAdmin }),
        fetchServiceAssignments({ orgId, tutorId: isAdmin ? null : tutorId }),
        isAdmin ? fetchTutorsPage({ orgId, pageSize: 100 }) : Promise.resolve(null),
        isAdmin
          ? fetchDogsPage({ orgId, pageSize: 100 }).then((r) => r.items)
          : tutorId
          ? fetchDogsByTutor({ orgId, tutorId })
          : Promise.resolve<DogRecord[]>([]),
      ]);

      if (!active) return;
      setServices(svcList);
      setAssignments(assignList);
      setTutors(tutorsRes?.items ?? []);
      setDogs(dogsList);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar o módulo de serviços."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isAdmin, tutorId]);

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

  const visibleServices = React.useMemo(
    () =>
      services.filter(
        (s) => modalityFilter === "all" || s.modality === modalityFilter
      ),
    [services, modalityFilter]
  );

  async function handleToggleActive(svc: ServiceRecord) {
    setError(null);
    try {
      await toggleServiceActive(svc.id, !svc.isActive);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar serviço.");
    }
  }

  async function handleUpdateAssignment(
    id: string,
    status: ServiceAssignmentStatus
  ) {
    setError(null);
    try {
      await updateServiceAssignmentStatusByStaff({
        assignmentId: id,
        status,
      });
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar solicitação.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Serviços"
        description={
          isAdmin
            ? "Cadastre serviços presenciais e online, vincule a tutores/cães e gerencie solicitações sem cobrança online nesta v1."
            : "Conheça os formatos de atendimento presencial e online e envie solicitações direto ao adestrador."
        }
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: isAdmin ? "/admin" : "/tutor" },
          { label: "Serviços" },
        ]}
        actions={
          isAdmin ? (
            <Button
              type="button"
              onClick={() => {
                setEditingService(null);
                setFormOpen(true);
              }}
              className="h-10 rounded-xl"
            >
              <Plus className="size-4" />
              <span>Novo serviço</span>
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="catalog" className="space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="h-10 w-max sm:w-auto">
            <TabsTrigger value="catalog" className="text-xs px-3">
              Catálogo ({services.length})
            </TabsTrigger>
            <TabsTrigger value="assignments" className="text-xs px-3">
              {isAdmin ? "Solicitações & Vínculos" : "Minhas Solicitações"} (
              {assignments.length})
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="catalog" className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "in_person", "online", "hybrid"] as const).map((mod) => (
              <Button
                key={mod}
                type="button"
                size="sm"
                variant={modalityFilter === mod ? "default" : "outline"}
                onClick={() => setModalityFilter(mod)}
                className="h-9 rounded-xl text-xs"
              >
                {mod === "all" ? "Todas modalidades" : MODALITY_LABELS[mod]}
              </Button>
            ))}
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-48 rounded-2xl" />
              <Skeleton className="h-48 rounded-2xl" />
            </div>
          ) : visibleServices.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="Nenhum serviço disponível"
              description={
                isAdmin
                  ? "Cadastre serviços presenciais, online ou híbridos para organizar atendimentos e solicitações."
                  : "O catálogo de serviços aparecerá aqui assim que o adestrador publicar."
              }
              actionLabel={isAdmin ? "Cadastrar primeiro serviço" : undefined}
              onAction={
                isAdmin
                  ? () => {
                      setEditingService(null);
                      setFormOpen(true);
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleServices.map((svc) => {
                const priceLabel = formatPriceReference(svc.priceCents);
                return (
                  <article
                    key={svc.id}
                    className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="rounded-full text-[11px] gap-1">
                          {svc.modality === "online" ? (
                            <Laptop className="size-3" />
                          ) : (
                            <MapPin className="size-3" />
                          )}
                          <span>{MODALITY_LABELS[svc.modality]}</span>
                        </Badge>
                        {!svc.isActive && (
                          <Badge variant="outline" className="rounded-full text-[10px]">
                            Inativo
                          </Badge>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground ml-auto">
                          <Clock className="size-3.5 text-sage" />
                          <span>{svc.durationMinutes} min</span>
                        </span>
                      </div>

                      <h3 className="font-heading text-base font-semibold text-foreground">
                        {svc.name}
                      </h3>

                      {svc.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                          {svc.description}
                        </p>
                      )}

                      {priceLabel && (
                        <p className="text-xs font-medium text-primary pt-1">
                          Referência informativa: {priceLabel}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/70">
                      {isAdmin ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setRequestService(svc)}
                            disabled={tutors.length === 0 || !svc.isActive}
                            className="h-9 rounded-xl text-xs flex-1"
                          >
                            Vincular tutor
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setEditingService(svc);
                              setFormOpen(true);
                            }}
                            className="size-9 rounded-xl"
                            aria-label={`Editar ${svc.name}`}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => void handleToggleActive(svc)}
                            className="size-9 rounded-xl"
                            aria-label={svc.isActive ? "Desativar" : "Ativar"}
                          >
                            {svc.isActive ? (
                              <Archive className="size-3.5" />
                            ) : (
                              <ArchiveRestore className="size-3.5" />
                            )}
                          </Button>
                        </>
                      ) : svc.allowTutorRequest !== false ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setRequestService(svc)}
                          className="h-10 rounded-xl text-xs w-full"
                        >
                          <Send className="size-3.5" />
                          <span>Solicitar serviço</span>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Vinculado via adestrador
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="assignments" className="space-y-3">
          {assignments.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="Nenhuma solicitação ou vínculo"
              description={
                isAdmin
                  ? "Solicitações enviadas pelos tutores e vínculos criados no catálogo aparecerão aqui."
                  : "Quando você solicitar algum serviço do catálogo, acompanhará o status aqui."
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {assignments.map((item) => (
                <article
                  key={item.id}
                  className="card-surface rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant={
                        item.status === "approved" ||
                        item.status === "active" ||
                        item.status === "completed"
                          ? "default"
                          : item.status === "rejected" || item.status === "cancelled"
                          ? "destructive"
                          : "secondary"
                      }
                      className="rounded-full text-[11px]"
                    >
                      {ASSIGNMENT_STATUS_LABELS[item.status]}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateRecife(item.createdAt)}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-heading text-base font-semibold text-foreground">
                      {item.serviceName || "Serviço"}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isAdmin && tutorsById[item.tutorId]
                        ? `Tutor: ${tutorsById[item.tutorId]}`
                        : ""}
                      {item.dogId && dogsById[item.dogId]
                        ? `${isAdmin && tutorsById[item.tutorId] ? " · " : ""}Cão: ${
                            dogsById[item.dogId]
                          }`
                        : ""}
                    </p>
                  </div>

                  {item.notes && (
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {item.notes}
                    </p>
                  )}

                  {item.staffNotes && (
                    <p className="text-xs text-primary bg-sage-soft/45 rounded-xl px-3 py-2">
                      <strong>Observação:</strong> {item.staffNotes}
                    </p>
                  )}

                  {isAdmin && item.status === "requested" && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border/70">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleUpdateAssignment(item.id, "approved")}
                        className="h-9 rounded-xl text-xs"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <span>Aprovar</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleUpdateAssignment(item.id, "rejected")}
                        className="h-9 rounded-xl text-xs text-destructive"
                      >
                        <XCircle className="size-3.5" />
                        <span>Recusar</span>
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {isAdmin && orgId && user && (
        <ServiceFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          orgId={orgId}
          actorUid={user.uid}
          service={editingService}
          onSaved={reload}
        />
      )}

      {orgId && user && (
        <ServiceRequestDialog
          open={Boolean(requestService)}
          onOpenChange={(next) => {
            if (!next) setRequestService(null);
          }}
          mode={mode}
          orgId={orgId}
          actorUid={user.uid}
          service={requestService}
          fixedTutorId={isAdmin ? undefined : tutorId ?? undefined}
          tutors={tutors}
          dogs={dogs}
          onCreated={reload}
        />
      )}
    </div>
  );
}
