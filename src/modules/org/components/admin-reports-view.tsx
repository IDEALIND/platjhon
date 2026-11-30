"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Dog,
  Download,
  FileSpreadsheet,
  Printer,
  Shield,
  Users,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import { PerformanceProductivityChart } from "@/modules/org/components/performance-chart";
import {
  buildConsolidatedReportCsv,
  fetchAuditLogs,
  fetchAutomationExecutions,
  fetchConsolidatedReports,
} from "@/modules/org/org-service";
import type {
  AuditLogRecord,
  AutomationExecutionRecord,
  ConsolidatedReportRow,
} from "@/types/org";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AdminReportsView() {
  const { claims } = useAuth();
  const orgId = claims.orgId;
  const isOwner = claims.role === "owner";

  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [report, setReport] = React.useState<ConsolidatedReportRow | null>(null);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogRecord[]>([]);
  const [automations, setAutomations] = React.useState<AutomationExecutionRecord[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId ? `${orgId}:${isOwner ? "owner" : "staff"}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    Promise.all([
      fetchConsolidatedReports(orgId),
      isOwner ? fetchAuditLogs(orgId) : Promise.resolve([]),
      isOwner ? fetchAutomationExecutions(orgId) : Promise.resolve([]),
    ])
      .then(([consolidated, logs, execs]) => {
        if (!active) return;
        setReport(consolidated);
        setAuditLogs(logs);
        setAutomations(execs);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível gerar os relatórios consolidados."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, isOwner]);

  function handleExportCsv() {
    if (!report) return;
    const csv = buildConsolidatedReportCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "relatorio-jhon-dog-trainer.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios Gerenciais e Auditoria"
        description="Consolidação real de clientes, cães, evolução comportamental, tarefas, vídeos, agenda, satisfação e logs."
        breadcrumbs={[
          { label: "Início", href: "/admin" },
          { label: "Relatórios" },
        ]}
        actions={
          report && (
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button
                type="button"
                variant="outline"
                onClick={handleExportCsv}
                className="h-9 rounded-xl text-xs bg-card"
              >
                <Download className="size-3.5" />
                <span>Exportar CSV</span>
              </Button>
              <Button
                type="button"
                onClick={() => window.print()}
                className="h-9 rounded-xl text-xs"
              >
                <Printer className="size-3.5" />
                <span>Imprimir / PDF</span>
              </Button>
            </div>
          )
        }
      />

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {loading || !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              label="Tutores ativos"
              value={`${report.tutorsActive} / ${report.tutorsTotal}`}
              helper="Base real de clientes"
              icon={Users}
              href="/admin/clientes"
              tone="forest"
            />
            <KpiCard
              label="Cães acompanhados"
              value={`${report.dogsActive} / ${report.dogsTotal}`}
              helper="Prontuários individuais"
              icon={Dog}
              href="/admin/caes"
              tone="sage"
            />
            <KpiCard
              label="Média comportamental"
              value={
                report.evaluationsAvgScore !== null
                  ? report.evaluationsAvgScore.toFixed(1)
                  : "—"
              }
              helper={`${report.evaluationsTotal} avaliações registradas`}
              icon={Activity}
              href="/admin/avaliacoes"
              tone="beige"
            />
            <KpiCard
              label="Progresso de planos"
              value={`${report.plansAvgProgress}%`}
              helper={`${report.plansActive} ativos · ${report.plansTotal} totais`}
              icon={ClipboardList}
              href="/admin/planos"
              tone="forest"
            />
            <KpiCard
              label="Tarefas aprovadas"
              value={`${report.tasksApproved} / ${report.tasksAssignedTotal}`}
              helper={`${report.tasksOverdueOrRevision} atrasadas/revisão`}
              icon={CheckCircle2}
              href="/admin/tarefas"
              tone="sage"
            />
            <KpiCard
              label="Atendimentos concluídos"
              value={`${report.appointmentsCompleted} / ${report.appointmentsTotal}`}
              helper={`${report.appointmentsConfirmed} confirmados · ${report.appointmentsCancelledOrRejected} cancelados`}
              icon={CalendarCheck}
              href="/admin/agenda"
              tone="default"
            />
            <KpiCard
              label="Vídeos analisados"
              value={`${report.videosReviewed} / ${report.videosTotal}`}
              helper={`${report.videosAwaitingReview} aguardando análise`}
              icon={Video}
              href="/admin/videos"
              tone="beige"
            />
            <KpiCard
              label="Satisfação dos tutores"
              value={
                report.reviewsAverage !== null ? `${report.reviewsAverage.toFixed(1)} ★` : "—"
              }
              helper={`${report.reviewsTotal} avaliações de atendimentos`}
              icon={Award}
              href="/admin/avaliacoes-adestrador"
              tone="forest"
            />
          </section>

          <Tabs defaultValue="analytics" className="space-y-4">
            <div className="overflow-x-auto pb-1">
              <TabsList className="h-10 w-max sm:w-auto">
                <TabsTrigger value="analytics" className="text-xs px-3">
                  Desempenho & Cães
                </TabsTrigger>
                {isOwner && (
                  <TabsTrigger value="audit" className="text-xs px-3">
                    Auditoria ({auditLogs.length})
                  </TabsTrigger>
                )}
                {isOwner && (
                  <TabsTrigger value="automations" className="text-xs px-3">
                    Automações & Push ({automations.length})
                  </TabsTrigger>
                )}
              </TabsList>
            </div>

            <TabsContent value="analytics" className="space-y-5">
              <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-heading text-base font-semibold text-foreground">
                    Volume operacional — Últimos 30 dias
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Série consolidada de atendimentos, tarefas aprovadas, avaliações e vídeos no fuso America/Recife.
                  </p>
                </div>
                <PerformanceProductivityChart
                  data={report.series30d}
                  periodLabel="30 dias"
                />
              </section>

              <div className="grid gap-5 lg:grid-cols-2">
                <section className="card-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-foreground">
                      Serviços mais solicitados
                    </h2>
                    <FileSpreadsheet className="size-4 text-sage" />
                  </div>
                  {report.topServices.length === 0 ? (
                    <EmptyState
                      icon={FileSpreadsheet}
                      compact
                      title="Nenhuma contratação ou solicitação de serviço"
                      description={`${report.servicesActiveCount} serviços cadastrados no catálogo.`}
                    />
                  ) : (
                    <div className="space-y-2">
                      {report.topServices.map((svc) => (
                        <div
                          key={svc.title}
                          className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-medium text-foreground truncate">{svc.title}</span>
                          <Badge variant="secondary" className="rounded-full tabular-nums">
                            {svc.count} registros
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-foreground">
                      Última média comportamental por cão
                    </h2>
                    <Dog className="size-4 text-sage" />
                  </div>
                  {report.recentDogsProgress.length === 0 ? (
                    <EmptyState
                      icon={Dog}
                      compact
                      title="Nenhum cão cadastrado"
                      description="Cadastre cães para visualizar o panorama de evolução."
                    />
                  ) : (
                    <div className="space-y-2">
                      {report.recentDogsProgress.map((dog) => (
                        <Link
                          key={dog.id}
                          href={`/admin/caes/${dog.id}`}
                          className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs hover:border-primary/30 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{dog.name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{dog.breed}</p>
                          </div>
                          <Badge
                            variant={dog.latestEvalScore !== null ? "default" : "outline"}
                            className="rounded-full tabular-nums shrink-0"
                          >
                            {dog.latestEvalScore !== null
                              ? `Nota ${dog.latestEvalScore.toFixed(1)}`
                              : "Sem avaliação"}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </TabsContent>

            {isOwner && (
              <TabsContent value="audit">
                <section className="card-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-foreground">
                      Trilha de Auditoria do Servidor (`auditLogs`)
                    </h2>
                    <Shield className="size-4 text-sage" />
                  </div>
                  {auditLogs.length === 0 ? (
                    <EmptyState
                      icon={Shield}
                      compact
                      title="Nenhum evento auditado ainda"
                      description="Provisionamento de acessos e confirmações transacionais registram entradas imutáveis aqui."
                    />
                  ) : (
                    <div className="space-y-2">
                      {auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">
                              {log.action}{" "}
                              <span className="font-normal text-muted-foreground">
                                ({log.targetCollection ?? "sistema"})
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              Ator: {log.actorRole} ({log.actorUid}) · Alvo: {log.targetId ?? "—"}
                            </p>
                          </div>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {formatDateTimeRecife(log.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </TabsContent>
            )}

            {isOwner && (
              <TabsContent value="automations">
                <section className="card-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-foreground">
                      Execuções de Notificação e Automação (`automationExecutions`)
                    </h2>
                    <Bell className="size-4 text-sage" />
                  </div>
                  {automations.length === 0 ? (
                    <EmptyState
                      icon={Bell}
                      compact
                      title="Nenhuma automação disparada ainda"
                      description="Disparos automáticos de agendamentos, tarefas, vídeos e avaliações aparecem aqui."
                    />
                  ) : (
                    <div className="space-y-2">
                      {automations.map((exec) => (
                        <div
                          key={exec.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">
                              {exec.triggerType} ·{" "}
                              <span className="font-normal text-muted-foreground">
                                {exec.entityType}/{exec.entityId}
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              In-app: {exec.inAppCreated ? "Sim" : "Não"} · Push enviados:{" "}
                              {exec.pushSentCount ?? 0}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="outline" className="rounded-full text-[10px]">
                              {exec.status}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {formatDateTimeRecife(exec.createdAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </TabsContent>
            )}
          </Tabs>
        </div>
      )}
    </div>
  );
}
