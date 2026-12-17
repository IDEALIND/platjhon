"use client";

import * as React from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { deleteTutorViaServer } from "@/modules/crm/crm-service";
import type { TutorRecord } from "@/types/crm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface TutorDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tutor: TutorRecord | null;
  onDeleted: () => void;
}

export function TutorDeleteDialog({
  open,
  onOpenChange,
  tutor,
  onDeleted,
}: TutorDeleteDialogProps) {
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirm() {
    if (!tutor) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTutorViaServer(tutor.id);
      handleOpenChange(false);
      onDeleted();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir o cliente."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <DialogTitle>Excluir cliente permanentemente?</DialogTitle>
          <DialogDescription>
            Você está prestes a excluir{" "}
            <strong className="text-foreground">{tutor?.name}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-xs leading-relaxed text-muted-foreground">
          Esta ação não pode ser desfeita. Também serão removidos todos os{" "}
          <strong className="text-foreground">
            cães, agendamentos, planos, tarefas, contratos
          </strong>{" "}
          e o{" "}
          <strong className="text-foreground">login de acesso do portal</strong>{" "}
          vinculados a este cliente.
        </div>

        {error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deleting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={deleting}
          >
            {deleting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Excluindo...
              </>
            ) : (
              <>
                <Trash2 className="mr-2 size-4" />
                Sim, excluir cliente
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
