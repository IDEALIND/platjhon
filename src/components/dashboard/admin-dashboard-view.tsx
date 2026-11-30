"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { PawTrailDecor } from "@/components/brand/canine-accents";
import {
  Activity,
  AlertCircle,
  Award,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Clock,
  Dog,
  PawPrint,
  Users,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { getRecifeTodayStr } from "@/lib/utils/recife-time";
import { fetchAdminCrmMetrics } from "@/modules/crm/crm-service";
import { PerformanceProductivityChart } from "@/modules/org/components/performance-chart";
import { fetchDashboardAnalytics } from "@/modules/org/org-service";
import type { AdminCrmMetrics } from "@/types/crm";
import type { DashboardAnalyticsBundle } from "@/types/org";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AdminDashboardView() {
  const { claims } = useAuth();
  const orgId = claims.orgId;

  const [agendaFilter, setAgendaFilter] = React.useState<"today" | "confirmed" | "pending">("today");
  const [performancePeriod, setPerformancePeriod] = React.useState<"7d" | "30d" | "90d">("30d");
  const [analytics, setAnalytics] = React.useState<DashboardAnalyticsBundle>({
    awaitingVideosCount: 0,
    reviewsCount: 0,
    averageReviewRating: null,
    series7d: [],
    series30d: [],
    series90d: [],
  });
  const [metrics, setMetrics] = React.useState<AdminCrmMetrics>({
    tutorsCount: 0,
    dogsCount: 0,
    activePlansCount: 0,
    pendingTasksCount: 0,
    submittedTasksCount: 0,
    completedTasksCount: 0,
    todayAppointmentsCount: 0,
    pendingAppointmentsCount: 0,
    confirmedAppointmentsCount: 0,
    agendaAppointments: [],
    recentActivities: [],
  });

  React.useEffect(() => {
    if (!orgId) return;
    let cancelled = false;

    Promise.all([fetchAdminCrmMetrics(orgId), fetchDashboardAnalytics(orgId)])
      .then(([crmData, analyticsData]) => {
        if (cancelled) return;
        setMetrics(crmData);
        setAnalytics(analyticsData);
      })
      .catch(() => {
        // Mantém 0 real caso erro transitório
      });

    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const kpis = [
    {
      label: "Total de tutores",
      value: metrics.tutorsCount,
      helper: "Dados reais · Collection tutors",
      icon: Users,
      href: "/admin/clientes",
      tone: "forest" as const,
    },
    {
      label: "Total de cães",
      value: metrics.dogsCount,
      helper: "Dados reais · Collection dogs",
      icon: Dog,
      href: "/admin/caes",
      tone: "sage" as const,
    },
    {
      label: "Atendimentos do dia",
      value: metrics.todayAppointmentsCount,
      helper: "Dados reais · America/Recife",
      icon: CalendarDays,
      href: "/admin/agenda",
      tone: "beige" as const,
    },
    {
      label: "Agendamentos pendentes",
      value: metrics.pendingAppointmentsCount,
      helper: "Aguardando confirmação · Agenda",
      icon: CalendarClock,
      href: "/admin/agenda",
      tone: "default" as const,
    },
    {
      label: "Atendimentos confirmados",
      value: metrics.confirmedAppointmentsCount,
      helper: "Com trava slotLocks · Agenda",
      icon: CalendarCheck,
      href: "/admin/agenda",
      tone: "sage" as const,
    },
    {
      label: "Tarefas pendentes",
      value: metrics.pendingTasksCount,
      helper: "Dados reais · Collection taskAssignments",
      icon: CheckSquare,
      href: "/admin/tarefas",
      tone: "default" as const,
    },
    {
      label: "Tarefas concluídas",
      value: metrics.completedTasksCount,
      helper: "Aprovadas · Collection taskAssignments",
      icon: CheckCircle2,
      href: "/admin/tarefas",
      tone: "sage" as const,
    },
    {
      label: "Vídeos aguardando análise",
      value: analytics.awaitingVideosCount,
      helper: "Envios privados · Vídeos",
      icon: Video,
      href: "/admin/videos",
      tone: "beige" as const,
    },
    {
      label: "Planos de treino ativos",
      value: metrics.activePlansCount,
      helper: "Dados reais · Collection trainingPlans",
      icon: ClipboardList,
      href: "/admin/planos",
      tone: "forest" as const,
    },
    {
      label: "Avaliação média",
      value:
        analytics.averageReviewRating !== null
          ? analytics.averageReviewRating.toFixed(1)
          : "—",
      helper:
        analytics.reviewsCount > 0
          ? `${analytics.reviewsCount} avaliações · Satisfação`
          : "Sem avaliações registradas",
      icon: Award,
      href: "/admin/avaliacoes-adestrador",
      tone: "beige" as const,
    },
  ];

  const pendingQueues = [
    {
      title: "Solicitações de agendamento",
      count: metrics.pendingAppointmentsCount,
      href: "/admin/agenda",
      description: "Aprovar, recusar ou propor novo horário.",
    },
    {
      title: "Vídeos aguardando análise",
      count: analytics.awaitingVideosCount,
      href: "/admin/videos",
      description: "Assistir envios e registrar orientação ao tutor.",
    },
    {
      title: "Tarefas enviadas para avaliação",
      count: metrics.submittedTasksCount,
      href: "/admin/tarefas",
      description: "Revisar comprovações e aprovar ou solicitar correção.",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel Administrativo"
        description="Visão executiva da operação. Indicadores de tutores, cães e atividades recentes atualizados em tempo real."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="h-9 px-3 rounded-lg bg-card font-normal text-xs">
              <Clock className="size-3.5 text-sage mr-1.5" />
              America/Recife
            </Badge>
            <Button variant="outline" className="h-9 rounded-lg bg-card" render={<Link href="/admin/clientes" />}>
              Clientes
            </Button>
            <Button className="h-9 rounded-lg" render={<Link href="/admin/caes" />}>
              Cães & Prontuários
            </Button>
          </div>
        }
      />

      {/* Destaque Visual Canino do Adestrador */}
      <section className="rounded-2xl bg-[#162B20] hero-canine-gradient text-[#F7F5F0] p-4 sm:p-5 border border-[#254334] shadow-md relative overflow-hidden">
        <PawTrailDecor
          tone="light"
          className="pointer-events-none absolute -right-4 bottom-0 w-56 opacity-40"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="hidden sm:block relative w-28 h-20 shrink-0 overflow-hidden rounded-xl border border-[#C9BFA9]/30 bg-[#102018] shadow-sm">
              <Image
                src="/images/hero-trainer-dog.jpg"
                alt="Sessão prática de adestramento canino"
                width={400}
                height={300}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <Badge
                variant="secondary"
                className="rounded-full bg-[#254A38] text-[#C9BFA9] border border-[#C9BFA9]/25 text-[11px] font-medium inline-flex items-center gap-1.5"
              >
                <PawPrint className="size-3" />
                <span>Centro de Operações Caninas</span>
              </Badge>
              <h2 className="font-heading text-base sm:text-lg font-semibold text-[#F7F5F0]">
                Acompanhe atendimentos, evoluções e vídeos em sintonia com cada tutor
              </h2>
              <p className="text-xs text-[#D6DDD8] line-clamp-2">
                Centralize fichas de comportamento, biblioteca de comandos e retornos diários em um único fluxo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              className="h-10 px-4 rounded-xl bg-[#F7F5F0] text-[#162B20] hover:bg-[#ECE7DC]"
              render={<Link href="/admin/agenda" />}
            >
              <CalendarDays className="size-4" />
              <span>Agenda</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-10 px-4 rounded-xl border-[#C9BFA9]/35 bg-transparent text-[#F7F5F0] hover:bg-[#244333] hover:text-white"
              render={<Link href="/admin/videos" />}
            >
              <Video className="size-4" />
              <span>Vídeos</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 10 Indicadores Reais */}
      <section aria-label="Indicadores principais">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} {...kpi} />
          ))}
        </div>
      </section>

      {/* Agenda do Dia + Pendências */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 card-surface rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-semibold text-foreground">
                Agenda do dia
              </h2>
              <p className="text-xs text-muted-foreground">
                Atendimentos presenciais e online no fuso America/Recife.
              </p>
            </div>

            <Tabs
              value={agendaFilter}
              onValueChange={(value) => setAgendaFilter(value as "today" | "confirmed" | "pending")}
            >
              <TabsList className="h-9">
                <TabsTrigger value="today" className="text-xs px-3">
                  Hoje
                </TabsTrigger>
                <TabsTrigger value="confirmed" className="text-xs px-3">
                  Confirmados
                </TabsTrigger>
                <TabsTrigger value="pending" className="text-xs px-3">
                  Pendentes
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {(() => {
            const todayStr = getRecifeTodayStr();
            const visibleAgenda = metrics.agendaAppointments.filter((appt) => {
              if (agendaFilter === "today") {
                return appt.dateStrRecife === todayStr;
              }
              if (agendaFilter === "confirmed") {
                return appt.status === "confirmed";
              }
              return (
                appt.status === "pending" || appt.status === "reschedule_requested"
              );
            });

            if (visibleAgenda.length === 0) {
              return (
                <EmptyState
                  icon={CalendarDays}
                  compact
                  title={
                    agendaFilter === "today"
                      ? "Nenhum atendimento agendado para hoje"
                      : agendaFilter === "confirmed"
                        ? "Nenhum atendimento confirmado"
                        : "Nenhuma solicitação pendente"
                  }
                  description="Os atendimentos presenciais e online agendados em /admin/agenda aparecerão aqui automaticamente."
                  actionLabel="Abrir módulo Agenda"
                  actionHref="/admin/agenda"
                />
              );
            }

            return (
              <div className="space-y-2.5">
                {visibleAgenda.slice(0, 5).map((appt) => (
                  <Link
                    key={appt.id}
                    href="/admin/agenda"
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/85 bg-background/60 p-3.5 hover:border-primary/30 hover:bg-sage-soft/40 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-foreground truncate">
                        {appt.startTimeLabel} · {appt.dogName} ({appt.tutorName})
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {appt.modality === "online" ? "Online" : "Presencial"}
                      </p>
                    </div>
                    <Badge
                      variant={appt.status === "confirmed" ? "default" : "secondary"}
                      className="rounded-full text-[11px] shrink-0"
                    >
                      {appt.status === "confirmed"
                        ? "Confirmado"
                        : appt.status === "reschedule_requested"
                          ? "Reagendar"
                          : "Pendente"}
                    </Badge>
                  </Link>
                ))}
              </div>
            );
          })()}
        </section>

        <section className="lg:col-span-5 card-surface rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-semibold text-foreground">
                Pendências
              </h2>
              <p className="text-xs text-muted-foreground">
                Itens que requerem atenção do adestrador.
              </p>
            </div>
            <AlertCircle className="size-4.5 text-sage shrink-0" />
          </div>

          <div className="space-y-2.5">
            {pendingQueues.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/85 bg-background/60 p-3.5 hover:border-primary/30 hover:bg-sage-soft/40 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                </div>
                <Badge
                  variant="secondary"
                  className="shrink-0 rounded-full min-w-8 justify-center tabular-nums"
                >
                  {item.count}
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Desempenho + Atividades Recentes Reais */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 card-surface rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-semibold text-foreground">
                Desempenho e Produtividade
              </h2>
              <p className="text-xs text-muted-foreground">
                Evolução de atendimentos, conclusão de tarefas e média de satisfação.
              </p>
            </div>

            <Tabs
              value={performancePeriod}
              onValueChange={(value) => setPerformancePeriod(value as "7d" | "30d" | "90d")}
            >
              <TabsList className="h-9">
                <TabsTrigger value="7d" className="text-xs px-2.5">
                  7 dias
                </TabsTrigger>
                <TabsTrigger value="30d" className="text-xs px-2.5">
                  30 dias
                </TabsTrigger>
                <TabsTrigger value="90d" className="text-xs px-2.5">
                  90 dias
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <PerformanceProductivityChart
            data={
              performancePeriod === "7d"
                ? analytics.series7d
                : performancePeriod === "30d"
                  ? analytics.series30d
                  : analytics.series90d
            }
            periodLabel={
              performancePeriod === "7d"
                ? "7 dias"
                : performancePeriod === "30d"
                  ? "30 dias"
                  : "90 dias"
            }
          />
        </section>

        <section className="lg:col-span-5 card-surface rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base sm:text-lg font-semibold text-foreground">
                Atividades recentes
              </h2>
              <p className="text-xs text-muted-foreground">
                Novos clientes, cães, tarefas, vídeos e agendamentos reais.
              </p>
            </div>
            <Activity className="size-4.5 text-sage shrink-0" />
          </div>

          {metrics.recentActivities.length === 0 ? (
            <EmptyState
              icon={Activity}
              compact
              title="Nenhuma atividade registrada"
              description="Cadastre seu primeiro tutor ou cão para acompanhar a linha do tempo real da operação."
            />
          ) : (
            <div className="space-y-2.5">
              {metrics.recentActivities.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/60 p-3 hover:border-primary/30 hover:bg-sage-soft/35 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {item.subtitle} · {formatDateTimeRecife(item.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
