"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Archive,
  ArchiveRestore,
  ClipboardCheck,
  Dog as DogIcon,
  HeartPulse,
  Pencil,
  Plus,
  ShieldAlert,
  User,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife } from "@/lib/utils/formatters";
import {
  fetchDogById,
  fetchDogHealthRecords,
  fetchTutorById,
  setDogArchiveStatus,
} from "@/modules/crm/crm-service";
import {
  DogStatusBadge,
  getDogSexLabel,
  getDogSizeLabel,
  getHealthRecordTypeLabel,
} from "@/modules/crm/components/status-badges";
import { DogFormDialog } from "@/modules/crm/components/dog-form-dialog";
import { DogHealthRecordDialog } from "@/modules/crm/components/dog-health-record-dialog";
import { EvaluationFormDialog } from "@/modules/evaluations/components/evaluation-form-dialog";
import { EvaluationHistoryPanel } from "@/modules/evaluations/components/evaluation-history-panel";
import { DogPlansSection } from "@/modules/exercises/components/dog-plans-section";
import { DogAppointmentsSection } from "@/modules/scheduling/components/dog-appointments-section";
import { DogTasksSection } from "@/modules/tasks/components/dog-tasks-section";
import { DogVideosSection } from "@/modules/videos/components/dog-videos-section";
import {
  fetchDogEvaluations,
  fetchEvaluationCriteria,
  fetchEvaluationTemplates,
} from "@/modules/evaluations/evaluations-service";
import type { DogHealthRecord, DogRecord, TutorRecord } from "@/types/crm";
import type {
  BehavioralEvaluationRecord,
  EvaluationCriterionRecord,
  EvaluationTemplateRecord,
} from "@/types/evaluations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function DogRecordView({
  dogId,
  mode,
}: {
  dogId: string;
  mode: "admin" | "tutor";
}) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const isAdmin = mode === "admin";

  const [dog, setDog] = React.useState<DogRecord | null>(null);
  const [tutor, setTutor] = React.useState<TutorRecord | null>(null);
  const [healthRecords, setHealthRecords] = React.useState<DogHealthRecord[]>([]);
  const [evaluations, setEvaluations] = React.useState<BehavioralEvaluationRecord[]>([]);
  const [criteria, setCriteria] = React.useState<EvaluationCriterionRecord[]>([]);
  const [templates, setTemplates] = React.useState<EvaluationTemplateRecord[]>([]);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [editOpen, setEditOpen] = React.useState(false);
  const [healthDialogOpen, setHealthDialogOpen] = React.useState(false);
  const [evalDialogOpen, setEvalDialogOpen] = React.useState(false);

  const queryKey = orgId ? `${orgId}:${dogId}:${mode}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    (async () => {
      const dogData = await fetchDogById(dogId);
      if (!active) return;
      if (!dogData) {
        setDog(null);
        return;
      }

      const [tutorData, healthList, evalList, criteriaList, templateList] = await Promise.all([
        fetchTutorById(dogData.tutorId),
        fetchDogHealthRecords({
          orgId,
          dogId: dogData.id,
          tutorId: isAdmin ? null : (claims.tutorId ?? dogData.tutorId),
        }),
        fetchDogEvaluations({
          orgId,
          dogId: dogData.id,
          tutorId: isAdmin ? null : (claims.tutorId ?? dogData.tutorId),
        }),
        isAdmin
          ? fetchEvaluationCriteria(orgId)
          : Promise.resolve<EvaluationCriterionRecord[]>([]),
        isAdmin
          ? fetchEvaluationTemplates(orgId)
          : Promise.resolve<EvaluationTemplateRecord[]>([]),
      ]);

      if (!active) return;
      setDog(dogData);
      setTutor(tutorData);
      setHealthRecords(healthList);
      setEvaluations(evalList);
      setCriteria(criteriaList);
      setTemplates(templateList);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar prontuário do cão.");
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, dogId, isAdmin, claims.tutorId]);

  async function handleToggleArchive() {
    if (!dog) return;
    try {
      await setDogArchiveStatus(dog.id, dog.status !== "archived");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao arquivar cão.");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!dog) {
    return (
      <EmptyState
        icon={DogIcon}
        title="Prontuário não encontrado"
        description={error ?? "Este animal não existe ou você não tem permissão para acessá-lo."}
        actionLabel={isAdmin ? "Voltar para Cães" : "Voltar para Meus cães"}
        actionHref={isAdmin ? "/admin/caes" : "/tutor/caes"}
      />
    );
  }

  const listHref = isAdmin ? "/admin/caes" : "/tutor/caes";
  const homeHref = isAdmin ? "/admin" : "/tutor";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Prontuário · ${dog.name}`}
        description={`${dog.breed || "Raça não informada"} · ${getDogSizeLabel(dog.size)} · ${getDogSexLabel(dog.sex)}`}
        breadcrumbs={[
          { label: isAdmin ? "Painel Geral" : "Início", href: homeHref },
          { label: isAdmin ? "Cães" : "Meus cães", href: listHref },
          { label: dog.name },
        ]}
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEvalDialogOpen(true)}
                className="h-10 rounded-xl bg-card"
              >
                <ClipboardCheck className="size-4 text-primary" />
                <span>Avaliar</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setHealthDialogOpen(true)}
                className="h-10 rounded-xl bg-card"
              >
                <HeartPulse className="size-4 text-primary" />
                <span>Registro de saúde</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleToggleArchive()}
                className="h-10 rounded-xl bg-card"
              >
                {dog.status === "archived" ? (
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
                onClick={() => setEditOpen(true)}
                className="h-10 rounded-xl"
              >
                <Pencil className="size-4" />
                <span>Editar prontuário</span>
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

      <section className="card-surface rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          <div className="size-24 sm:size-28 rounded-2xl border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
            {dog.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={dog.photoUrl} alt={dog.name} className="size-full object-cover" />
            ) : (
              <DogIcon className="size-10 text-sage" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-3 w-full">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-heading text-xl sm:text-2xl font-semibold text-foreground">
                {dog.name}
              </h2>
              <DogStatusBadge status={dog.status} />
              {dog.neutered && (
                <Badge variant="outline" className="rounded-full text-xs">
                  Castrado
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-muted-foreground">Raça</p>
                <p className="font-medium text-foreground mt-0.5">{dog.breed || "Não informada"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Idade / Nascimento</p>
                <p className="font-medium text-foreground mt-0.5">
                  {dog.ageMonths != null
                    ? (() => {
                        const years = Math.floor(dog.ageMonths / 12);
                        const remMonths = dog.ageMonths % 12;
                        if (years <= 0) {
                          return remMonths === 1 ? "1 mês" : `${remMonths} meses`;
                        }
                        const yearPart = years === 1 ? "1 ano" : `${years} anos`;
                        if (remMonths <= 0) return yearPart;
                        const monthPart = remMonths === 1 ? "1 mês" : `${remMonths} meses`;
                        return `${yearPart} e ${monthPart}`;
                      })()
                    : "—"}
                  {dog.birthDate ? ` (${formatDateRecife(dog.birthDate)})` : ""}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Peso / Porte</p>
                <p className="font-medium text-foreground mt-0.5">
                  {dog.weightKg ? `${dog.weightKg} kg` : "—"} · {getDogSizeLabel(dog.size)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Tutor responsável</p>
                {tutor ? (
                  isAdmin ? (
                    <Link
                      href={`/admin/clientes/${tutor.id}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline mt-0.5"
                    >
                      <User className="size-3" />
                      <span>{tutor.name}</span>
                    </Link>
                  ) : (
                    <p className="font-medium text-foreground mt-0.5">{tutor.name}</p>
                  )
                ) : (
                  <p className="font-medium text-foreground mt-0.5">—</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Tabs defaultValue="overview" className="space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="h-10 w-max sm:w-auto">
            <TabsTrigger value="overview" className="text-xs px-3">
              Comportamento
            </TabsTrigger>
            <TabsTrigger value="health" className="text-xs px-3">
              Saúde ({healthRecords.length})
            </TabsTrigger>
            <TabsTrigger value="evaluations" className="text-xs px-3">
              Avaliações ({evaluations.length})
            </TabsTrigger>
            <TabsTrigger value="plans" className="text-xs px-3">
              Planos & Exercícios
            </TabsTrigger>
            <TabsTrigger value="tasks" className="text-xs px-3">
              Tarefas & Vídeos
            </TabsTrigger>
            <TabsTrigger value="appointments" className="text-xs px-3">
              Atendimentos
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card-surface rounded-2xl p-5 space-y-3">
              <h3 className="font-heading text-base font-semibold">
                Histórico comportamental & Temperamento
              </h3>
              <div className="space-y-2.5 text-xs">
                <div>
                  <p className="text-muted-foreground">Temperamento</p>
                  <p className="text-foreground mt-0.5 leading-relaxed">
                    {dog.temperament || "Não informado."}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Histórico comportamental</p>
                  <p className="text-foreground mt-0.5 leading-relaxed whitespace-pre-line">
                    {dog.behaviorHistory || "Nenhum histórico detalhado informado."}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Observações</p>
                  <p className="text-foreground mt-0.5 leading-relaxed whitespace-pre-line">
                    {dog.observations || "Sem observações adicionais."}
                  </p>
                </div>
              </div>
            </section>

            <section className="card-surface rounded-2xl p-5 space-y-4">
              <h3 className="font-heading text-base font-semibold">
                Medos, Gatilhos, Dificuldades e Objetivos
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="text-muted-foreground mb-1.5">Objetivos do treinamento</p>
                  {dog.behaviorGoals?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {dog.behaviorGoals.map((item) => (
                        <Badge key={item} className="rounded-full bg-sage-soft text-primary border border-primary/20">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Nenhum objetivo listado.</p>
                  )}
                </div>

                <div>
                  <p className="text-muted-foreground mb-1.5">Medos</p>
                  {dog.fears?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {dog.fears.map((item) => (
                        <Badge key={item} variant="secondary" className="rounded-full">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Nenhum medo registrado.</p>
                  )}
                </div>

                <div>
                  <p className="text-muted-foreground mb-1.5">Gatilhos</p>
                  {dog.triggers?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {dog.triggers.map((item) => (
                        <Badge key={item} variant="outline" className="rounded-full">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Nenhum gatilho registrado.</p>
                  )}
                </div>

                <div>
                  <p className="text-muted-foreground mb-1.5">Dificuldades</p>
                  {dog.difficulties?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {dog.difficulties.map((item) => (
                        <Badge key={item} variant="outline" className="rounded-full border-destructive/30 text-destructive">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Nenhuma dificuldade listada.</p>
                  )}
                </div>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="health" className="space-y-4">
          <div className="card-surface rounded-2xl p-5 grid gap-4 sm:grid-cols-3 text-xs">
            <div>
              <p className="text-muted-foreground">Alergias informadas</p>
              <p className="text-foreground font-medium mt-1">
                {dog.allergies || "Nenhuma alergia relatada"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Medicações em uso</p>
              <p className="text-foreground font-medium mt-1">
                {dog.medications || "Nenhuma medicação em uso"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Observações clínicas</p>
              <p className="text-foreground mt-1 leading-relaxed">
                {dog.medicalNotes || "Sem observações clínicas adicionais"}
              </p>
            </div>
          </div>

          <div className="card-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-base font-semibold">
                Histórico de saúde e ocorrências
              </h3>
              {isAdmin && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setHealthDialogOpen(true)}
                  className="h-9 rounded-xl"
                >
                  <Plus className="size-3.5" />
                  <span>Adicionar registro</span>
                </Button>
              )}
            </div>

            {healthRecords.length === 0 ? (
              <EmptyState
                icon={ShieldAlert}
                compact
                title="Nenhum registro clínico adicionado"
                description="Vacinas, vermífugos, medicações ou orientações veterinárias ficarão reunidos aqui."
              />
            ) : (
              <div className="space-y-3">
                {healthRecords.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-xl border border-border bg-background/60 p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          {getHealthRecordTypeLabel(record.recordType)}
                        </Badge>
                        <p className="font-medium text-sm text-foreground">{record.title}</p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDateRecife(record.administeredAt || record.createdAt)}
                      </span>
                    </div>
                    {record.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {record.description}
                      </p>
                    )}
                    {(record.veterinarian || record.clinicName || record.nextDueAt) && (
                      <p className="text-[11px] text-muted-foreground pt-1">
                        {record.veterinarian ? `Vet.: ${record.veterinarian}` : ""}
                        {record.clinicName ? ` · Clínica: ${record.clinicName}` : ""}
                        {record.nextDueAt
                          ? ` · Próximo reforço: ${formatDateRecife(record.nextDueAt)}`
                          : ""}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="evaluations">
          <EvaluationHistoryPanel
            evaluations={evaluations}
            dogName={dog.name}
            canCreate={isAdmin}
            onCreateClick={() => setEvalDialogOpen(true)}
          />
        </TabsContent>

        <TabsContent value="plans">
          {orgId && user && (
            <DogPlansSection
              dog={dog}
              tutor={tutor}
              orgId={orgId}
              actorUid={user.uid}
              actorRole={
                claims.role === "owner" || claims.role === "trainer"
                  ? claims.role
                  : "tutor"
              }
              isAdmin={isAdmin}
            />
          )}
        </TabsContent>

        <TabsContent value="tasks">
          <div className="grid gap-5 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2">
              {orgId && user && (
                <DogTasksSection
                  dog={dog}
                  tutor={tutor}
                  orgId={orgId}
                  actorUid={user.uid}
                  isAdmin={isAdmin}
                />
              )}
            </div>
            {orgId && user && (
              <div className="card-surface rounded-2xl p-4">
                <DogVideosSection
                  orgId={orgId}
                  actorUid={user.uid}
                  isAdmin={isAdmin}
                  fixedTutorId={tutor?.id ?? dog.tutorId}
                  dogs={[dog]}
                  defaultDogId={dog.id}
                />
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="appointments">
          <div className="grid gap-5 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2">
              {orgId && user && (
                <DogAppointmentsSection
                  dog={dog}
                  tutor={tutor}
                  orgId={orgId}
                  actorUid={user.uid}
                  isAdmin={isAdmin}
                />
              )}
            </div>
            <EmptyState
              icon={Activity}
              compact
              title="Evolução Consolidada"
              description="Consulte a aba Avaliações para gráficos históricos 1–5 e a aba Planos para execuções reais."
            />
          </div>
        </TabsContent>
      </Tabs>

      {isAdmin && orgId && user && tutor && (
        <>
          <DogFormDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            orgId={orgId}
            actorUid={user.uid}
            tutors={[tutor]}
            dog={dog}
            onSaved={reload}
          />
          <DogHealthRecordDialog
            open={healthDialogOpen}
            onOpenChange={setHealthDialogOpen}
            orgId={orgId}
            tutorId={dog.tutorId}
            dogId={dog.id}
            actorUid={user.uid}
            onCreated={reload}
          />
          <EvaluationFormDialog
            open={evalDialogOpen}
            onOpenChange={setEvalDialogOpen}
            orgId={orgId}
            actorUid={user.uid}
            evaluatorName={user.displayName ?? user.email ?? null}
            dogs={[dog]}
            defaultDogId={dog.id}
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
