"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Dog as DogIcon, PawPrint } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { fetchDogsByTutor } from "@/modules/crm/crm-service";
import {
  DogStatusBadge,
  getDogSexLabel,
  getDogSizeLabel,
} from "@/modules/crm/components/status-badges";
import type { DogRecord } from "@/types/crm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export function TutorDogsView() {
  const { claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId;

  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId && tutorId ? `${orgId}:${tutorId}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId || !tutorId) return;
    let active = true;

    fetchDogsByTutor({ orgId, tutorId })
      .then((list) => {
        if (!active) return;
        setDogs(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Não foi possível carregar seus cães.");
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, tutorId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meus cães"
        description="Acompanhe os perfis, características, orientações de saúde e prontuários individuais dos seus cães."
        breadcrumbs={[{ label: "Início", href: "/tutor" }, { label: "Meus cães" }]}
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : dogs.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title="Nenhum cão vinculado ainda"
          description="Assim que o adestrador cadastrar seu(s) cão(es) vinculados à sua conta, os prontuários estarão disponíveis aqui."
          actionLabel="Voltar ao Início"
          actionHref="/tutor"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {dogs.map((dog) => (
            <Link
              key={dog.id}
              href={`/tutor/caes/${dog.id}`}
              className="group card-surface rounded-2xl p-4 sm:p-5 flex flex-col gap-4 hover:border-primary/30 transition-all"
            >
              <div className="flex items-start gap-3.5">
                <div className="size-16 rounded-2xl border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                  {dog.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={dog.photoUrl} alt={dog.name} className="size-full object-cover" />
                  ) : (
                    <DogIcon className="size-7 text-sage" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-lg font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                      {dog.name}
                    </h2>
                    <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary shrink-0" />
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {dog.breed || "Raça não informada"} · {getDogSizeLabel(dog.size)} ·{" "}
                    {getDogSexLabel(dog.sex)}
                  </p>
                  <div className="pt-1">
                    <DogStatusBadge status={dog.status} />
                  </div>
                </div>
              </div>

              {dog.behaviorGoals && dog.behaviorGoals.length > 0 && (
                <div className="pt-3 border-t border-border/60 flex flex-wrap gap-1.5">
                  {dog.behaviorGoals.slice(0, 3).map((goal) => (
                    <Badge
                      key={goal}
                      variant="secondary"
                      className="rounded-full text-[11px] font-normal"
                    >
                      {goal}
                    </Badge>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
