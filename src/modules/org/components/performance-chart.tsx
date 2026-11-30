"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import type { PeriodActivityBucket } from "@/types/org";

export function PerformanceProductivityChart({
  data,
  periodLabel,
}: {
  data: PeriodActivityBucket[];
  periodLabel: string;
}) {
  const totals = React.useMemo(() => {
    return data.reduce(
      (acc, d) => ({
        appointments: acc.appointments + d.appointments,
        tasksCompleted: acc.tasksCompleted + d.tasksCompleted,
        evaluations: acc.evaluations + d.evaluations,
        videos: acc.videos + d.videos,
      }),
      { appointments: 0, tasksCompleted: 0, evaluations: 0, videos: 0 }
    );
  }, [data]);

  const grandTotal =
    totals.appointments + totals.tasksCompleted + totals.evaluations + totals.videos;

  // Agrupa visualmente em até 12 colunas quando a janela for longa (30d/90d)
  const bars = React.useMemo(() => {
    if (data.length <= 12) return data;
    const chunkSize = Math.ceil(data.length / 10);
    const grouped: PeriodActivityBucket[] = [];
    for (let i = 0; i < data.length; i += chunkSize) {
      const slice = data.slice(i, i + chunkSize);
      const first = slice[0];
      grouped.push({
        dateStr: first.dateStr,
        label: slice.length > 1 ? `${first.label.slice(0, 5)}` : first.label,
        appointments: slice.reduce((a, b) => a + b.appointments, 0),
        tasksCompleted: slice.reduce((a, b) => a + b.tasksCompleted, 0),
        evaluations: slice.reduce((a, b) => a + b.evaluations, 0),
        videos: slice.reduce((a, b) => a + b.videos, 0),
      });
    }
    return grouped;
  }, [data]);

  if (grandTotal === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        compact
        title={`Sem atividades registradas nos últimos ${periodLabel}`}
        description="As barras reais serão desenhadas automaticamente quando houver atendimentos, tarefas aprovadas, avaliações ou vídeos neste intervalo."
        actionLabel="Ver Relatórios"
        actionHref="/admin/relatorios"
      />
    );
  }

  const maxStack = Math.max(
    1,
    ...bars.map((b) => b.appointments + b.tasksCompleted + b.evaluations + b.videos)
  );

  const svgWidth = 640;
  const svgHeight = 200;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const colW = plotW / Math.max(1, bars.length);
  const barW = Math.min(32, Math.max(12, colW * 0.54));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2.5 rounded-xs bg-[#1B3B2B]" />
            <span>Atendimentos</span>
          </div>
          <p className="mt-1 font-heading text-base font-semibold tabular-nums">
            {totals.appointments}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2.5 rounded-xs bg-[#5B7A68]" />
            <span>Tarefas aprovadas</span>
          </div>
          <p className="mt-1 font-heading text-base font-semibold tabular-nums">
            {totals.tasksCompleted}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2.5 rounded-xs bg-[#A78B56]" />
            <span>Avaliações</span>
          </div>
          <p className="mt-1 font-heading text-base font-semibold tabular-nums">
            {totals.evaluations}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="size-2.5 rounded-xs bg-[#C9BFA9]" />
            <span>Vídeos enviados</span>
          </div>
          <p className="mt-1 font-heading text-base font-semibold tabular-nums">
            {totals.videos}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border/80 bg-background/50 p-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[340px]"
          role="img"
          aria-label={`Gráfico real de desempenho dos últimos ${periodLabel}`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            const labelVal = Math.round(maxStack * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#E5E1D8"
                  strokeDasharray={ratio === 0 ? undefined : "3 4"}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#6B7280"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {bars.map((bar, idx) => {
            const x = padLeft + idx * colW + (colW - barW) / 2;
            const segments = [
              { value: bar.appointments, color: "#1B3B2B" },
              { value: bar.tasksCompleted, color: "#5B7A68" },
              { value: bar.evaluations, color: "#A78B56" },
              { value: bar.videos, color: "#C9BFA9" },
            ];
            let currentBottom = padTop + plotH;

            return (
              <g key={`${bar.dateStr}-${idx}`}>
                {segments.map((seg, sIdx) => {
                  if (seg.value <= 0) return null;
                  const h = (seg.value / maxStack) * plotH;
                  const y = currentBottom - h;
                  currentBottom = y;
                  return (
                    <rect
                      key={sIdx}
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, h)}
                      rx={2}
                      fill={seg.color}
                    />
                  );
                })}
                <text
                  x={x + barW / 2}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#6B7280"
                >
                  {bar.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
