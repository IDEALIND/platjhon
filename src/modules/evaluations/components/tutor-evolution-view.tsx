"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Dog as DogIcon } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { fetchDogsByTutor } from "@/modules/crm/crm-service";
import { EvaluationHistoryPanel } from "@/modules/evaluations/components/evaluation-history-panel";
import { fetchDogEvaluations } from "@/modules/evaluations/evaluations-service";
import { DogVideosSection } from "@/modules/videos/components/dog-videos-section";
import type { DogRecord } from "@/types/crm";
import type { BehavioralEvaluationRecord } from "@/types/evaluations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function TutorEvolutionView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId;

  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [selectedDogId, setSelectedDogId] = React.useState<string>("");
  const [evaluations, setEvaluations] = React.useState<BehavioralEvaluationRecord[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey =
    orgId && tutorId ? `${orgId}:${tutorId}:${selectedDogId || "auto"}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId || !tutorId) return;
    let active = true;

    (async () => {
      const tutorDogs = await fetchDogsByTutor({ orgId, tutorId });
      if (!active) return;

      const targetDog =
        tutorDogs.find((d) => d.id === selectedDogId) ??
        tutorDogs.find((d) => d.status === "active") ??
        tutorDogs[0] ??
        null;

      const evalList = targetDog
        ? await fetchDogEvaluations({
            orgId,
            dogId: targetDog.id,
            tutorId,
          })
        : [];

      if (!active) return;
      setDogs(tutorDogs);
      setEvaluations(evalList);
      setError(null);
    })()
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar a evolução comportamental."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, tutorId, selectedDogId]);

  const currentDog =
    dogs.find((d) => d.id === selectedDogId) ??
    dogs.find((d) => d.status === "active") ??
    dogs[0] ??
    null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evolução e Vídeos"
        description="Acompanhe os gráficos comportamentais, comparativos históricos e registros enviados pelo adestrador."
        breadcrumbs={[
          { label: "Início", href: "/tutor" },
          { label: "Evolução e Vídeos" },
        ]}
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : !currentDog ? (
        <EmptyState
          icon={DogIcon}
          title="Nenhum cão vinculado à sua conta"
          description="Assim que o adestrador cadastrar e vincular seu cão, a evolução comportamental aparecerá aqui."
          actionLabel="Ir para Meus cães"
          actionHref="/tutor/caes"
        />
      ) : (
        <Tabs defaultValue="evolution" className="space-y-4">
          <div className="overflow-x-auto pb-1">
            <TabsList className="h-10 w-max sm:w-auto">
              <TabsTrigger value="evolution" className="text-xs px-3">
                Evolução ({evaluations.length})
              </TabsTrigger>
              <TabsTrigger value="videos" className="text-xs px-3">
                Vídeos de Treino
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="evolution" className="space-y-5">
            <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {dogs.length > 1 ? (
                <div className="space-y-1.5 w-full sm:max-w-sm">
                  <Label htmlFor="tutor-dog-select" className="text-xs font-medium">
                    Selecionar cão
                  </Label>
                  <Select
                    value={currentDog.id}
                    onValueChange={(next) => {
                      if (next) setSelectedDogId(next);
                    }}
                  >
                    <SelectTrigger id="tutor-dog-select" className="h-11 rounded-xl bg-background">
                      <SelectValue>{currentDog.name}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {dogs.map((dog) => (
                        <SelectItem key={dog.id} value={dog.id}>
                          {dog.name}
                          {dog.breed ? ` (${dog.breed})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div>
                  <p className="text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                    Prontuário em acompanhamento
                  </p>
                  <p className="font-heading text-lg font-semibold text-foreground">
                    {currentDog.name}
                  </p>
                </div>
              )}

              <Link
                href={`/tutor/caes/${currentDog.id}`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 text-xs font-medium text-foreground hover:bg-muted transition-colors shrink-0"
              >
                <span>Ver prontuário de {currentDog.name}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </section>

            <EvaluationHistoryPanel
              evaluations={evaluations}
              dogName={currentDog.name}
              canCreate={false}
            />
          </TabsContent>

          <TabsContent value="videos">
            {orgId && tutorId && user && (
              <section className="card-surface rounded-2xl p-4 sm:p-5">
                <DogVideosSection
                  orgId={orgId}
                  actorUid={user.uid}
                  isAdmin={false}
                  fixedTutorId={tutorId}
                  dogs={dogs}
                  defaultDogId={currentDog.id}
                />
              </section>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
