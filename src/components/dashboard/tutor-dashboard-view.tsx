"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { PawTrailDecor } from "@/components/brand/canine-accents";
import {
  Activity,
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Dog as DogIcon,
  Dumbbell,
  MessageSquareHeart,
  PawPrint,
  Sparkles,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { KpiCard } from "@/components/shared/kpi-card";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { fetchDogsByTutor } from "@/modules/crm/crm-service";
import { DogStatusBadge, getDogSizeLabel } from "@/modules/crm/components/status-badges";
import { subscribeUserUnreadNotificationCount } from "@/modules/notifications/notifications-service";
import {
  fetchTutorDashboardSummary,
  type TutorDashboardSummary,
} from "@/modules/org/org-service";
import type { DogRecord } from "@/types/crm";
import type { TaskAssignmentStatus } from "@/types/tasks-services";
import { VIDEO_STATUS_LABELS } from "@/types/videos-notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TUTOR_TASK_STATUS_LABELS: Record<TaskAssignmentStatus, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  submitted: "Enviada",
  approved: "Aprovada",
  needs_revision: "Correção",
  cancelled: "Cancelada",
};

export function TutorDashboardView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const tutorId = claims.tutorId;

  const [dogs, setDogs] = React.useState<DogRecord[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [summary, setSummary] = React.useState<TutorDashboardSummary>({
    tasksPendingCount: 0,
    pendingExercisesCount: 0,
    upcomingAppointmentsCount: 0,
    recentTasks: [],
    recentVideos: [],
  });

  React.useEffect(() => {
    if (!orgId || !tutorId) return;
    let cancelled = false;

    Promise.all([
      fetchDogsByTutor({ orgId, tutorId }),
      fetchTutorDashboardSummary({ orgId, tutorId }),
    ])
      .then(([list, summaryData]) => {
        if (cancelled) return;
        setDogs(list);
        setSummary(summaryData);
      })
      .catch(() => {
        // Mantém vazio seguro
      });

    return () => {
      cancelled = true;
    };
  }, [orgId, tutorId]);

  React.useEffect(() => {
    return subscribeUserUnreadNotificationCount({
      orgId: orgId ?? null,
      userId: user?.uid ?? null,
      onCount: setUnreadCount,
    });
  }, [orgId, user?.uid]);

  const firstName = (user?.displayName || "").trim().split(/\s+/)[0] || "Tutor";

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Saudação Personalizada */}
      <section className="rounded-2xl bg-[#162B20] hero-canine-gradient text-[#F7F5F0] p-5 sm:p-6 shadow-md border border-[#254334] relative overflow-hidden">
        <PawTrailDecor
          tone="light"
          className="pointer-events-none absolute -right-4 -bottom-2 w-60 opacity-45"
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="hidden sm:block relative size-20 shrink-0 overflow-hidden rounded-2xl border border-[#C9BFA9]/35 shadow-sm bg-[#102018]">
              <Image
                src="/images/dog-portrait-card.jpg"
                alt="Retrato canino JHON DOG TRAINER"
                width={320}
                height={180}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-1.5">
              <Badge
                variant="secondary"
                className="rounded-full bg-[#254A38] text-[#F7F5F0] border border-[#C9BFA9]/30 text-[11px] font-medium inline-flex items-center gap-1.5"
              >
                <PawPrint className="size-3 text-[#C9BFA9]" />
                <span>Área do Tutor</span>
              </Badge>
              <h1 className="font-heading text-xl sm:text-2xl font-semibold tracking-tight">
                Olá, {firstName}! Acompanhe a evolução do seu cão
              </h1>
              <p className="text-xs sm:text-sm text-[#D6DDD8] max-w-xl leading-relaxed">
                Consulte os prontuários dos seus cães, realize treinos diários, envie vídeos para
                avaliação do adestrador e solicite atendimentos pelo celular.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              variant="secondary"
              className="h-11 px-4 rounded-xl bg-[#F7F5F0] text-[#162B20] hover:bg-[#ECE7DC]"
              render={<Link href="/tutor/agendamentos" />}
            >
              <CalendarDays className="size-4" />
              <span>Solicitar atendimento</span>
            </Button>
            <Button
              variant="outline"
              className="h-11 px-4 rounded-xl border-[#C9BFA9]/35 bg-transparent text-[#F7F5F0] hover:bg-[#244333] hover:text-white"
              render={<Link href="/tutor/servicos" />}
            >
              <Sparkles className="size-4" />
              <span>Ver serviços</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Resumo Objetivo Real */}
      <section aria-label="Resumo do tutor" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          label="Cães cadastrados"
          value={dogs.length}
          helper="Dados reais · Meus cães"
          icon={PawPrint}
          href="/tutor/caes"
          tone="sage"
        />
        <KpiCard
          label="Tarefas pendentes"
          value={summary.tasksPendingCount}
          helper="Atividades em aberto"
          icon={CheckSquare}
          href="/tutor/tarefas"
          tone="beige"
        />
        <KpiCard
          label="Exercícios pendentes"
          value={summary.pendingExercisesCount}
          helper="Nos planos de treino ativos"
          icon={Dumbbell}
          href="/tutor/planos"
          tone="forest"
        />
        <KpiCard
          label="Próximos atendimentos"
          value={summary.upcomingAppointmentsCount}
          helper="Agenda confirmada e pendente"
          icon={CalendarDays}
          href="/tutor/agendamentos"
          tone="default"
        />
      </section>

      {/* Meus Cães + Tarefas Recentes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                Meus cães cadastrados
              </h2>
              <p className="text-xs text-muted-foreground">
                Prontuários individuais vinculados à sua conta.
              </p>
            </div>
            <Button variant="ghost" size="sm" className="h-9 text-xs text-primary" render={<Link href="/tutor/caes" />}>
              Ver todos
            </Button>
          </div>

          {dogs.length === 0 ? (
            <EmptyState
              icon={PawPrint}
              compact
              title="Nenhum cão vinculado ainda"
              description="Quando o adestrador vincular seus cães à sua conta, os prontuários aparecerão aqui."
            />
          ) : (
            <div className="space-y-2.5">
              {dogs.map((dog) => (
                <Link
                  key={dog.id}
                  href={`/tutor/caes/${dog.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3 hover:border-primary/30 transition-colors"
                >
                  <div className="size-12 rounded-xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
                    {dog.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={dog.photoUrl} alt={dog.name} className="size-full object-cover" />
                    ) : (
                      <DogIcon className="size-5 text-sage" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground truncate">{dog.name}</p>
                      <DogStatusBadge status={dog.status} />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {dog.breed || "Raça não informada"} · {getDogSizeLabel(dog.size)}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                Tarefas recentes
              </h2>
              <p className="text-xs text-muted-foreground">
                Atividades recomendadas com envio de fotos ou vídeos.
              </p>
            </div>
            <Button variant="ghost" size="sm" className="h-9 text-xs text-primary" render={<Link href="/tutor/tarefas" />}>
              Abrir tarefas
            </Button>
          </div>

          {summary.recentTasks.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              compact
              title="Nenhuma tarefa atribuída ainda"
              description="Quando uma tarefa for atribuída, você poderá iniciar, enviar comprovação e acompanhar a aprovação aqui."
            />
          ) : (
            <div className="space-y-2.5">
              {summary.recentTasks.map((task) => (
                <Link
                  key={task.id}
                  href="/tutor/tarefas"
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 hover:border-primary/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {task.title || "Tarefa de treino"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Criada em {formatDateTimeRecife(task.createdAt)}
                    </p>
                  </div>
                  <Badge variant="outline" className="rounded-full text-[10px] shrink-0">
                    {TUTOR_TASK_STATUS_LABELS[task.status] ?? task.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Vídeos enviados + Feedbacks + Evolução + Notificações */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Vídeos enviados & Feedbacks
            </h2>
            <Button variant="ghost" size="sm" className="h-9 text-xs text-primary" render={<Link href="/tutor/evolucao" />}>
              Enviar vídeo
            </Button>
          </div>
          {summary.recentVideos.length === 0 ? (
            <EmptyState
              icon={Video}
              compact
              title="Nenhum vídeo enviado"
              description="Envie vídeos direto da câmera ou galeria em Evolução para receber comentários do adestrador."
              actionLabel="Abrir Evolução e Vídeos"
              actionHref="/tutor/evolucao"
            />
          ) : (
            <div className="space-y-2.5">
              {summary.recentVideos.map((vid) => (
                <Link
                  key={vid.id}
                  href="/tutor/evolucao"
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 hover:border-primary/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{vid.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {vid.trainerFeedback
                        ? `Feedback: ${vid.trainerFeedback}`
                        : formatDateTimeRecife(vid.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={vid.status === "reviewed" ? "default" : "secondary"}
                    className="rounded-full text-[10px] shrink-0"
                  >
                    {VIDEO_STATUS_LABELS[vid.status] ?? vid.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Evolução & Notificações
            </h2>
            <Activity className="size-4 text-sage" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/tutor/evolucao"
              className="rounded-xl border border-border bg-background/60 p-3.5 hover:border-primary/30 transition-colors space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Activity className="size-3.5 text-primary" />
                <span>Evolução dos cães</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Gráficos reais de progresso e vídeos privados analisados.
              </p>
            </Link>

            <Link
              href="/tutor/avaliacoes"
              className="rounded-xl border border-border bg-background/60 p-3.5 hover:border-primary/30 transition-colors space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <MessageSquareHeart className="size-3.5 text-primary" />
                <span>Feedbacks e Avaliações</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Avalie atendimentos concluídos e leia respostas do adestrador.
              </p>
            </Link>
          </div>
          <Link
            href="/tutor/historico"
            className="rounded-xl border border-dashed border-border bg-muted/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs text-muted-foreground hover:border-primary/30 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Bell className="size-4 shrink-0 text-sage" />
              <span>
                {unreadCount > 0
                  ? `${unreadCount} notificação(ões) não lida(s) na central do topo.`
                  : "Histórico consolidado de atividades atualizado."}
              </span>
            </div>
            <ChevronRight className="size-3.5 shrink-0" />
          </Link>
        </section>
      </div>
    </div>
  );
}
