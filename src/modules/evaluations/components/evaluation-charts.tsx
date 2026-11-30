"use client";

import * as React from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, TrendingUp } from "lucide-react";
import { formatDateRecife } from "@/lib/utils/formatters";
import type { BehavioralEvaluationRecord } from "@/types/evaluations";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "cn";

interface EvaluationChartsProps {
  evaluations: BehavioralEvaluationRecord[];
}

function shortDate(ts: BehavioralEvaluationRecord["evaluatedAt"]): string {
  const formatted = formatDateRecife(ts);
  return formatted === "—" ? "—" : formatted.slice(0, 5);
}

export function EvaluationCharts({ evaluations }: EvaluationChartsProps) {
  // Ordena cronologicamente (mais antiga -> mais recente) para o gráfico temporal
  const chronological = React.useMemo(
    () =>
      [...evaluations].sort(
        (a, b) => a.evaluatedAt.toMillis() - b.evaluatedAt.toMillis()
      ),
    [evaluations]
  );

  // Lista única de critérios presentes nas avaliações do cão
  const availableCriteria = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of chronological) {
      for (const s of ev.scores) {
        if (!map.has(s.criterionId)) {
          map.set(s.criterionId, s.criterionName || s.criterionId);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [chronological]);

  const [selectedMetric, setSelectedMetric] = React.useState<string>("overall");
  const [currentEvalId, setCurrentEvalId] = React.useState<string>(
    () => chronological[chronological.length - 1]?.id ?? ""
  );
  const [previousEvalId, setPreviousEvalId] = React.useState<string>(
    () =>
      chronological.length >= 2
        ? chronological[chronological.length - 2].id
        : chronological[0]?.id ?? ""
  );

  const resolvedCurrentId = chronological.some((e) => e.id === currentEvalId)
    ? currentEvalId
    : (chronological[chronological.length - 1]?.id ?? "");

  const resolvedPreviousId = chronological.some((e) => e.id === previousEvalId)
    ? previousEvalId
    : chronological.length >= 2
      ? chronological[chronological.length - 2].id
      : (chronological[0]?.id ?? "");

  const currentEval = chronological.find((e) => e.id === resolvedCurrentId);
  const previousEval = chronological.find((e) => e.id === resolvedPreviousId);

  const seriesPoints = React.useMemo(() => {
    return chronological.map((ev) => {
      if (selectedMetric === "overall") {
        return {
          id: ev.id,
          label: shortDate(ev.evaluatedAt),
          fullDate: formatDateRecife(ev.evaluatedAt),
          value: Number(ev.overallScore),
        };
      }
      const match = ev.scores.find((s) => s.criterionId === selectedMetric);
      return {
        id: ev.id,
        label: shortDate(ev.evaluatedAt),
        fullDate: formatDateRecife(ev.evaluatedAt),
        value: match ? Number(match.score) : null,
      };
    });
  }, [chronological, selectedMetric]);

  const validPoints = seriesPoints.filter(
    (p): p is { id: string; label: string; fullDate: string; value: number } =>
      p.value !== null
  );

  // Geometria SVG fixa com viewBox responsivo
  const svgW = 560;
  const svgH = 210;
  const padL = 34;
  const padR = 22;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const coords = validPoints.map((pt, idx) => {
    const x =
      validPoints.length === 1
        ? padL + plotW / 2
        : padL + (idx / (validPoints.length - 1)) * plotW;
    const clamped = Math.min(5, Math.max(1, pt.value));
    const y = padT + ((5 - clamped) / 4) * plotH;
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPoints =
    coords.length >= 2
      ? `${coords[0].x},${padT + plotH} ${polylinePoints} ${coords[coords.length - 1].x},${padT + plotH}`
      : "";

  // Dados comparativos por critério
  const comparisonRows = React.useMemo(() => {
    if (!currentEval) return [];
    const prevMap = new Map<string, number>();
    if (previousEval) {
      for (const s of previousEval.scores) {
        prevMap.set(s.criterionId, s.score);
      }
    }

    return currentEval.scores.map((curr) => {
      const prev = prevMap.get(curr.criterionId) ?? null;
      const delta = prev !== null ? curr.score - prev : null;
      return {
        criterionId: curr.criterionId,
        criterionName: curr.criterionName || curr.criterionId,
        currentScore: curr.score,
        previousScore: prev,
        delta,
      };
    });
  }, [currentEval, previousEval]);

  if (chronological.length === 0) return null;

  const overallDelta =
    currentEval && previousEval && currentEval.id !== previousEval.id
      ? Number((currentEval.overallScore - previousEval.overallScore).toFixed(2))
      : null;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Gráfico Temporal de Evolução */}
      <section className="lg:col-span-6 card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-heading text-base font-semibold text-foreground flex items-center gap-2">
              <TrendingUp className="size-4 text-primary" />
              <span>Evolução comportamental</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Escala real de 1 a 5 ao longo das avaliações registradas.
            </p>
          </div>

          <Select
            value={selectedMetric}
            onValueChange={(next) => {
              if (next) setSelectedMetric(next);
            }}
          >
            <SelectTrigger className="w-full sm:w-52 h-9 rounded-xl text-xs">
              <SelectValue>
                {selectedMetric === "overall"
                  ? "Média geral (1–5)"
                  : (availableCriteria.find((c) => c.id === selectedMetric)?.name ??
                      "Média geral (1–5)")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overall">Média geral (1–5)</SelectItem>
              {availableCriteria.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto"
            role="img"
            aria-label="Gráfico de evolução comportamental"
          >
            <defs>
              <linearGradient id="jdtEvalArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5B7A68" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#5B7A68" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Linhas de grade 1..5 */}
            {[1, 2, 3, 4, 5].map((tick) => {
              const y = padT + ((5 - tick) / 4) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="#E5DFD3"
                    strokeDasharray={tick === 1 ? undefined : "3 4"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#58635D"
                    fontFamily="var(--font-mono)"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {areaPoints && <polygon points={areaPoints} fill="url(#jdtEvalArea)" />}

            {coords.length >= 2 && (
              <polyline
                fill="none"
                stroke="#1B3B2B"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            )}

            {coords.map((pt) => (
              <g key={pt.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="5.5"
                  fill="#FFFFFF"
                  stroke="#1B3B2B"
                  strokeWidth="2.75"
                />
                <text
                  x={pt.x}
                  y={pt.y - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#1B3B2B"
                >
                  {pt.value.toFixed(1)}
                </text>
                <text
                  x={pt.x}
                  y={svgH - 10}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#58635D"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {validPoints.length === 1 && (
          <p className="text-[11px] text-muted-foreground">
            Primeira avaliação registrada em {validPoints[0].fullDate}. Registre novas avaliações ao
            longo do acompanhamento para traçar a curva comparativa.
          </p>
        )}
      </section>

      {/* Comparativo entre Avaliações */}
      <section className="lg:col-span-6 card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-heading text-base font-semibold text-foreground">
              Comparativo por critério
            </h3>
            <p className="text-xs text-muted-foreground">
              Compare a avaliação atual com qualquer avaliação anterior do histórico.
            </p>
          </div>

          {overallDelta !== null && (
            <Badge
              className={cn(
                "rounded-full gap-1 shrink-0",
                overallDelta > 0
                  ? "bg-sage-soft text-primary border border-primary/20"
                  : overallDelta < 0
                    ? "bg-destructive/10 text-destructive border border-destructive/20"
                    : "bg-muted text-muted-foreground"
              )}
            >
              {overallDelta > 0 ? (
                <ArrowUpRight className="size-3.5" />
              ) : overallDelta < 0 ? (
                <ArrowDownRight className="size-3.5" />
              ) : (
                <ArrowRight className="size-3.5" />
              )}
              <span>
                {overallDelta > 0 ? `+${overallDelta.toFixed(2)}` : overallDelta.toFixed(2)} pts
              </span>
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">Avaliação atual</span>
            <Select
              value={resolvedCurrentId}
              onValueChange={(next) => {
                if (next) setCurrentEvalId(next);
              }}
            >
              <SelectTrigger className="w-full h-9 rounded-xl text-xs">
                <SelectValue>
                  {(() => {
                    const ev = chronological.find((e) => e.id === resolvedCurrentId);
                    return ev
                      ? `${formatDateRecife(ev.evaluatedAt)} · Nota ${ev.overallScore.toFixed(1)}`
                      : "Selecione";
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {[...chronological].reverse().map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>
                    {formatDateRecife(ev.evaluatedAt)} · Nota {ev.overallScore.toFixed(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              Comparar com anterior
            </span>
            <Select
              value={resolvedPreviousId}
              onValueChange={(next) => {
                if (next) setPreviousEvalId(next);
              }}
            >
              <SelectTrigger className="w-full h-9 rounded-xl text-xs">
                <SelectValue>
                  {(() => {
                    const ev = chronological.find((e) => e.id === resolvedPreviousId);
                    return ev
                      ? `${formatDateRecife(ev.evaluatedAt)} · Nota ${ev.overallScore.toFixed(1)}`
                      : "Selecione";
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {[...chronological].reverse().map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>
                    {formatDateRecife(ev.evaluatedAt)} · Nota {ev.overallScore.toFixed(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3 pt-1 max-h-[270px] overflow-y-auto pr-1">
          {comparisonRows.map((row) => {
            const currWidth = (row.currentScore / 5) * 100;
            const prevWidth = row.previousScore !== null ? (row.previousScore / 5) * 100 : 0;

            return (
              <div key={row.criterionId} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground truncate">{row.criterionName}</span>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                    {row.previousScore !== null && currentEval?.id !== previousEval?.id && (
                      <span className="text-muted-foreground">
                        {row.previousScore} → {row.currentScore}
                      </span>
                    )}
                    {currentEval?.id === previousEval?.id && (
                      <span className="text-foreground font-semibold">{row.currentScore}/5</span>
                    )}
                    {row.delta !== null && currentEval?.id !== previousEval?.id && (
                      <span
                        className={cn(
                          "font-semibold",
                          row.delta > 0
                            ? "text-primary"
                            : row.delta < 0
                              ? "text-destructive"
                              : "text-muted-foreground"
                        )}
                      >
                        {row.delta > 0 ? `+${row.delta}` : row.delta === 0 ? "0" : row.delta}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${currWidth}%` }}
                    />
                  </div>
                  {row.previousScore !== null && currentEval?.id !== previousEval?.id && (
                    <div className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C9BFA9] transition-all duration-300"
                        style={{ width: `${prevWidth}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 pt-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            <span>Atual</span>
          </span>
          {currentEval?.id !== previousEval?.id && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#C9BFA9]" />
              <span>Anterior</span>
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
