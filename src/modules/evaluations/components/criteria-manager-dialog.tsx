"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Layers, Loader2, Plus, Sparkles } from "lucide-react";
import {
  evaluationCriterionSchema,
  evaluationTemplateSchema,
} from "@/lib/validators/evaluations";
import {
  createEvaluationCriterion,
  createEvaluationTemplate,
  seedDefaultEvaluationCriteria,
  toggleEvaluationCriterionActive,
} from "@/modules/evaluations/evaluations-service";
import type {
  EvaluationCriterionRecord,
  EvaluationTemplateRecord,
} from "@/types/evaluations";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

interface CriteriaManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  criteria: EvaluationCriterionRecord[];
  templates: EvaluationTemplateRecord[];
  onChanged: () => void;
}

function CriteriaManagerBody({
  onOpenChange,
  orgId,
  actorUid,
  criteria,
  templates,
  onChanged,
}: Omit<CriteriaManagerDialogProps, "open">) {
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [description, setDescription] = React.useState("");

  const [tplName, setTplName] = React.useState("");
  const [tplDesc, setTplDesc] = React.useState("");
  const [selectedCriteriaIds, setSelectedCriteriaIds] = React.useState<string[]>(() =>
    criteria.filter((c) => c.isActive).map((c) => c.id)
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  async function handleSeedDefaults() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await seedDefaultEvaluationCriteria({ orgId, actorUid });
      setNotice("Os 10 critérios oficiais e o modelo padrão foram criados.");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar critérios padrão.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCriterion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = evaluationCriterionSchema.safeParse({ name, category, description });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Critério inválido.");
      return;
    }

    setSaving(true);
    try {
      await createEvaluationCriterion({
        orgId,
        actorUid,
        orderIndex: criteria.length,
        data: parsed.data,
      });
      setName("");
      setCategory("");
      setDescription("");
      setNotice("Critério personalizado adicionado.");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar critério.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(criterion: EvaluationCriterionRecord) {
    setError(null);
    try {
      await toggleEvaluationCriterionActive(criterion.id, !criterion.isActive);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar critério.");
    }
  }

  async function handleCreateTemplate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = evaluationTemplateSchema.safeParse({
      name: tplName,
      description: tplDesc,
      criteriaIds: selectedCriteriaIds,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Modelo inválido.");
      return;
    }

    setSaving(true);
    try {
      await createEvaluationTemplate({
        orgId,
        actorUid,
        data: parsed.data,
      });
      setTplName("");
      setTplDesc("");
      setNotice("Modelo de avaliação criado.");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar modelo.");
    } finally {
      setSaving(false);
    }
  }

  function toggleCriteriaSelection(id: string) {
    setSelectedCriteriaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 20)
    );
  }

  return (
    <div className="space-y-4">
      {criteria.length === 0 && (
        <div className="rounded-xl border border-primary/20 bg-sage-soft/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-primary">Inicializar critérios padrão</p>
            <p className="text-xs text-muted-foreground">
              Cria automaticamente os 10 critérios fundamentais (Obediência, Socialização,
              Ansiedade, Reatividade, etc.).
            </p>
          </div>
          <Button
            type="button"
            disabled={saving}
            onClick={() => void handleSeedDefaults()}
            className="h-9 rounded-xl shrink-0"
          >
            <Sparkles className="size-3.5" />
            <span>Gerar 10 critérios</span>
          </Button>
        </div>
      )}

      <Tabs defaultValue="criteria" className="space-y-4">
        <TabsList className="h-9">
          <TabsTrigger value="criteria" className="text-xs">
            Critérios ({criteria.length})
          </TabsTrigger>
          <TabsTrigger value="templates" className="text-xs">
            Modelos ({templates.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="criteria" className="space-y-4">
          <form
            onSubmit={handleAddCriterion}
            className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3"
          >
            <p className="text-xs font-semibold text-foreground">Novo critério personalizado</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Input
                value={name}
                disabled={saving}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome (ex.: Foco em ambientes públicos)"
                className="h-10 rounded-xl bg-card"
              />
              <Input
                value={category}
                disabled={saving}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Categoria (ex.: Autocontrole)"
                className="h-10 rounded-xl bg-card"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={description}
                disabled={saving}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Orientação do que observar na nota 1 a 5 (opcional)"
                className="h-10 rounded-xl bg-card flex-1"
              />
              <Button type="submit" disabled={saving} className="h-10 px-4 rounded-xl shrink-0">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                <span>Adicionar</span>
              </Button>
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
            {criteria.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-foreground truncate">{item.name}</p>
                    {item.category && (
                      <Badge variant="outline" className="text-[10px] rounded-full">
                        {item.category}
                      </Badge>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-muted-foreground truncate">{item.description}</p>
                  )}
                </div>

                <Switch
                  checked={item.isActive}
                  onCheckedChange={() => void handleToggleActive(item)}
                />
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <form
            onSubmit={handleCreateTemplate}
            className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3"
          >
            <p className="text-xs font-semibold text-foreground">Novo modelo de avaliação</p>
            <div className="space-y-2.5">
              <Input
                value={tplName}
                disabled={saving}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Nome do modelo (ex.: Avaliação de Filhotes)"
                className="h-10 rounded-xl bg-card"
              />
              <Textarea
                rows={2}
                value={tplDesc}
                disabled={saving}
                onChange={(e) => setTplDesc(e.target.value)}
                placeholder="Objetivo deste modelo..."
                className="rounded-xl bg-card"
              />
              <div className="space-y-1.5">
                <Label className="text-xs">Critérios incluídos ({selectedCriteriaIds.length}/20)</Label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                  {criteria
                    .filter((c) => c.isActive)
                    .map((c) => {
                      const active = selectedCriteriaIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCriteriaSelection(c.id)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors",
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card text-muted-foreground border-border hover:text-foreground"
                          )}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                </div>
              </div>
              <Button type="submit" disabled={saving || criteria.length === 0} className="h-9 rounded-xl">
                <Layers className="size-3.5" />
                <span>Criar modelo</span>
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-border bg-card px-3.5 py-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">{tpl.name}</p>
                  <Badge variant="secondary" className="text-[10px] rounded-full">
                    {tpl.criteriaIds.length} critérios
                  </Badge>
                </div>
                {tpl.description && (
                  <p className="text-[11px] text-muted-foreground">{tpl.description}</p>
                )}
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert className="border-primary/25 bg-sage-soft/75 rounded-xl">
          <CheckCircle2 className="size-4 text-primary" />
          <AlertDescription className="text-xs text-primary">{notice}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" onClick={() => onOpenChange(false)} className="h-10 rounded-xl">
          Fechar
        </Button>
      </DialogFooter>
    </div>
  );
}

export function CriteriaManagerDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  criteria,
  templates,
  onChanged,
}: CriteriaManagerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>Critérios e Modelos de Avaliação</DialogTitle>
          <DialogDescription>
            Personalize os critérios de 1 a 5 avaliados e monte modelos reutilizáveis para cada
            perfil de atendimento.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <CriteriaManagerBody
            key={`${criteria.length}-${templates.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            criteria={criteria}
            templates={templates}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
