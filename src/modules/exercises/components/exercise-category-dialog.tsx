"use client";

import * as React from "react";
import { AlertCircle, FolderPlus, Loader2 } from "lucide-react";
import { exerciseCategoryFormSchema } from "@/lib/validators/exercises";
import {
  createExerciseCategory,
  toggleExerciseCategoryActive,
} from "@/modules/exercises/exercises-service";
import type { ExerciseCategoryRecord } from "@/types/exercises";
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
import { Textarea } from "@/components/ui/textarea";

interface ExerciseCategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  categories: ExerciseCategoryRecord[];
  onChanged: () => void;
}

function CategoryManagerBody({
  onOpenChange,
  orgId,
  actorUid,
  categories,
  onChanged,
}: Omit<ExerciseCategoryDialogProps, "open">) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = exerciseCategoryFormSchema.safeParse({ name, description });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados da categoria.");
      return;
    }

    setSaving(true);
    try {
      await createExerciseCategory({
        orgId,
        actorUid,
        orderIndex: categories.length,
        data: parsed.data,
      });
      setName("");
      setDescription("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar categoria.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(cat: ExerciseCategoryRecord, nextActive: boolean) {
    setError(null);
    try {
      await toggleExerciseCategoryActive(cat.id, nextActive);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao atualizar categoria.");
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 rounded-2xl border border-border bg-muted/25 p-4">
        <p className="text-xs font-semibold text-foreground">Nova categoria</p>
        <div className="space-y-1.5">
          <Label htmlFor="cat-name" className="text-xs">
            Nome da categoria *
          </Label>
          <Input
            id="cat-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Dessensibilização Sonora"
            className="h-10 rounded-xl bg-background"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cat-desc" className="text-xs">
            Descrição breve
          </Label>
          <Textarea
            id="cat-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Objetivo geral dos exercícios desta categoria..."
            rows={2}
            className="rounded-xl bg-background resize-none"
          />
        </div>
        <Button type="submit" disabled={saving} className="h-10 rounded-xl w-full sm:w-auto">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <FolderPlus className="size-4" />}
          <span>{saving ? "Salvando..." : "Adicionar categoria"}</span>
        </Button>
      </form>

      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        <p className="text-xs font-semibold text-foreground">
          Categorias cadastradas ({categories.length})
        </p>
        {categories.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3">
            Nenhuma categoria criada ainda. Crie acima ou carregue os comandos base.
          </p>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground truncate">{cat.name}</p>
                  {!cat.isActive && (
                    <Badge variant="outline" className="rounded-full text-[10px]">
                      Arquivada
                    </Badge>
                  )}
                </div>
                {cat.description && (
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {cat.description}
                  </p>
                )}
              </div>
              <Switch
                checked={cat.isActive}
                onCheckedChange={(checked) => void handleToggle(cat, checked)}
                aria-label={`Ativar ou arquivar categoria ${cat.name}`}
              />
            </div>
          ))
        )}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          className="h-10 rounded-xl"
        >
          Fechar
        </Button>
      </DialogFooter>
    </div>
  );
}

export function ExerciseCategoryDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  categories,
  onChanged,
}: ExerciseCategoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Categorias da Biblioteca
          </DialogTitle>
          <DialogDescription>
            Crie quantas categorias desejar para organizar comandos, socialização e treinos específicos.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CategoryManagerBody
            key={`${orgId}-${categories.length}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            categories={categories}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
