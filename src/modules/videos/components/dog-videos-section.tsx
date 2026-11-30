"use client";

import * as React from "react";
import { Clock, Plus, Video } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { fetchActiveExercisesDirectory } from "@/modules/exercises/exercises-service";
import { VideoUploadDialog } from "@/modules/videos/components/video-upload-dialog";
import { fetchVideoSubmissions } from "@/modules/videos/videos-service";
import type { DogRecord } from "@/types/crm";
import type { ExerciseRecord } from "@/types/exercises";
import {
  VIDEO_STATUS_LABELS,
  type VideoSubmissionRecord,
} from "@/types/videos-notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface DogVideosSectionProps {
  orgId: string;
  actorUid: string;
  isAdmin: boolean;
  fixedTutorId?: string;
  dogs: DogRecord[];
  defaultDogId?: string;
}

export function DogVideosSection({
  orgId,
  actorUid,
  isAdmin,
  fixedTutorId,
  dogs,
  defaultDogId,
}: DogVideosSectionProps) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [videos, setVideos] = React.useState<VideoSubmissionRecord[]>([]);
  const [exercises, setExercises] = React.useState<ExerciseRecord[]>([]);
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);

  const queryKey = `${orgId}:${defaultDogId ?? "all"}:${fixedTutorId ?? "staff"}:${refreshTick}`;
  const loading = resolvedKey !== queryKey;

  const reload = React.useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetchVideoSubmissions({
        orgId,
        tutorId: isAdmin ? null : fixedTutorId ?? null,
        dogId: defaultDogId,
      }),
      fetchActiveExercisesDirectory(orgId),
    ])
      .then(([vidList, exList]) => {
        if (!active) return;
        setVideos(vidList);
        setExercises(exList);
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isAdmin, fixedTutorId, defaultDogId]);

  const dogsById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const d of dogs) map[d.id] = d.name;
    return map;
  }, [dogs]);

  if (loading) {
    return <Skeleton className="h-44 rounded-2xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-base font-semibold text-foreground">
          Vídeos de treino privados ({videos.length})
        </h3>
        <Button
          type="button"
          size="sm"
          onClick={() => setUploadOpen(true)}
          disabled={dogs.length === 0}
          className="h-9 rounded-xl text-xs"
        >
          <Plus className="size-3.5" />
          <span>Enviar vídeo</span>
        </Button>
      </div>

      {videos.length === 0 ? (
        <EmptyState
          icon={Video}
          compact
          title="Nenhum vídeo privado enviado"
          description="Envie gravações curtas pela câmera ou galeria para análise técnica e feedback individual."
          actionLabel={dogs.length > 0 ? "Enviar primeiro vídeo" : undefined}
          onAction={dogs.length > 0 ? () => setUploadOpen(true) : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {videos.map((vid) => (
            <article
              key={vid.id}
              className="card-surface rounded-2xl overflow-hidden space-y-2.5"
            >
              {vid.videoUrl && (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={vid.videoUrl}
                  className="w-full max-h-52 bg-black object-contain"
                />
              )}
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant={vid.status === "reviewed" ? "default" : "secondary"}
                    className="rounded-full text-[10px]"
                  >
                    {VIDEO_STATUS_LABELS[vid.status]}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="size-3" />
                    <span>{formatDateTimeRecife(vid.createdAt)}</span>
                  </span>
                </div>
                <p className="font-heading text-sm font-semibold text-foreground">
                  {vid.title}
                </p>
                {dogsById[vid.dogId] && (
                  <p className="text-muted-foreground">Cão: {dogsById[vid.dogId]}</p>
                )}
                {vid.trainerFeedback && (
                  <div className="rounded-xl bg-sage-soft/50 border border-primary/20 p-2.5 text-foreground">
                    <strong className="text-primary block mb-0.5">
                      Retorno do adestrador:
                    </strong>
                    {vid.trainerFeedback}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <VideoUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        orgId={orgId}
        actorUid={actorUid}
        isStaffActor={isAdmin}
        fixedTutorId={isAdmin ? undefined : fixedTutorId}
        dogs={dogs}
        defaultDogId={defaultDogId}
        exercises={exercises}
        onUploaded={reload}
      />
    </div>
  );
}
