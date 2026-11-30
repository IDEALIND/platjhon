"use client";

import * as React from "react";
import { Database, Filter, LayoutGrid, List, PawPrint, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ADMIN_NAV_ITEMS, TUTOR_NAV_ITEMS } from "@/lib/navigation";
import { cn } from "cn";

export interface ModulePlaceholderProps {
  navId: string;
  title: string;
  description: string;
  environment: "admin" | "tutor";
  stageTag: string;
  collections: string[];
  columns: string[];
  capabilities: string[];
  emptyTitle: string;
  emptyDescription: string;
  filterTabs?: string[];
}

export function ModulePlaceholder({
  navId,
  title,
  description,
  environment,
  stageTag,
  collections,
  columns,
  capabilities,
  emptyTitle,
  emptyDescription,
  filterTabs = ["Todos", "Ativos", "Pendentes"],
}: ModulePlaceholderProps) {
  const [searchTerm, setSearchTerm] = React.useState("");
  const [activeTab, setActiveTab] = React.useState(filterTabs[0] ?? "Todos");
  const [viewMode, setViewMode] = React.useState<"table" | "cards">("table");

  const homeHref = environment === "admin" ? "/admin" : "/tutor";
  const homeLabel = environment === "admin" ? "Painel Geral" : "Início";

  const navCollection = environment === "admin" ? ADMIN_NAV_ITEMS : TUTOR_NAV_ITEMS;
  const Icon = navCollection.find((item) => item.id === navId)?.icon ?? PawPrint;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={[{ label: homeLabel, href: homeHref }, { label: title }]}
        badge={`Estrutura ${stageTag}`}
      />

      {/* Barra de busca, filtros de estado e alternância Lista/Cards */}
      <div className="card-surface rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={`Filtrar em ${title.toLowerCase()}...`}
              className="pl-9 h-10 bg-background/60"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mr-1">
                <Filter className="size-3.5" />
                Visão:
              </span>
              {filterTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "min-h-9 rounded-lg px-3 text-xs font-medium transition-colors",
                    activeTab === tab
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="hidden md:inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
              <Button
                type="button"
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("table")}
                aria-label="Visualização em tabela"
                className="h-8 px-2.5"
              >
                <List className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant={viewMode === "cards" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("cards")}
                aria-label="Visualização em cartões"
                className="h-8 px-2.5"
              >
                <LayoutGrid className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs text-muted-foreground">
          <span>
            Filtro ativo: <strong className="text-foreground">{activeTab}</strong>
            {searchTerm.trim() ? ` · termo "${searchTerm.trim()}"` : ""}
          </span>
          <span>0 registros carregados</span>
        </div>
      </div>

      {/* Estrutura adaptativa: Tabela no Desktop quando em modo tabela + Lista estrutural no Mobile */}
      <div className="card-surface rounded-xl overflow-hidden">
        {viewMode === "table" && (
          <div className="hidden md:grid grid-cols-4 gap-4 border-b border-border bg-muted/45 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            {columns.slice(0, 4).map((col) => (
              <div key={col} className="truncate">
                {col}
              </div>
            ))}
          </div>
        )}

        <div className="p-4 sm:p-6">
          <EmptyState
            icon={Icon}
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={`Voltar para ${homeLabel}`}
            actionHref={homeHref}
          />
        </div>
      </div>

      {/* Especificação técnica transparente do módulo para a etapa correspondente */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-surface rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-primary">
            <Database className="size-3.5" />
            Estrutura de dados prevista ({stageTag})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {collections.map((collection) => (
              <Badge
                key={collection}
                variant="outline"
                className="font-mono text-[11px] bg-background border-border text-foreground/85"
              >
                {collection}
              </Badge>
            ))}
          </div>
        </div>

        <div className="card-surface rounded-xl p-4 sm:p-5 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-primary">
            Fluxos que serão ativados neste módulo
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
            {capabilities.map((cap) => (
              <li key={cap} className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-sage shrink-0" />
                <span className="truncate">{cap}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
