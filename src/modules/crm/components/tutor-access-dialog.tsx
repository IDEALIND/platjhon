"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, RefreshCw } from "lucide-react";
import {
  tutorAccessSchema,
  type TutorAccessFormValues,
} from "@/lib/validators/crm";
import { createTutorPortalAccess } from "@/modules/crm/crm-service";
import type { TutorRecord } from "@/types/crm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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

interface TutorAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tutor: TutorRecord | null;
  onCreated: () => void;
}

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#";
  let result = "";
  for (let i = 0; i < 10; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function TutorAccessBody({
  tutor,
  onOpenChange,
  onCreated,
}: {
  tutor: TutorRecord;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [values, setValues] = React.useState<TutorAccessFormValues>(() => ({
    email: tutor.email ?? "",
    displayName: tutor.name,
    temporaryPassword: generateStrongPassword(),
  }));
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof TutorAccessFormValues, string>>
  >({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [createdInfo, setCreatedInfo] = React.useState<{ uid: string } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = tutorAccessSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof TutorAccessFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof TutorAccessFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await createTutorPortalAccess({
        tutorId: tutor.id,
        data: parsed.data,
      });
      setCreatedInfo({ uid: res.uid });
      onCreated();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o acesso do tutor no servidor."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (createdInfo) {
    return (
      <div className="space-y-4">
        <Alert className="border-primary/25 bg-sage-soft/75 rounded-xl">
          <CheckCircle2 className="size-4 text-primary" />
          <AlertTitle className="text-xs font-semibold text-primary">
            Acesso individual liberado
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground space-y-1.5">
            <p>
              Conta vinculada com sucesso para{" "}
              <strong className="text-foreground">{values.email}</strong>.
            </p>
            <p className="font-mono text-[11px] bg-card px-2 py-1 rounded border border-border">
              Senha inicial: {values.temporaryPassword}
            </p>
            <p>
              Compartilhe com o tutor de forma segura. Ele poderá alterar a senha dentro de{" "}
              <strong>Meu Perfil</strong>.
            </p>
          </AlertDescription>
        </Alert>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)} className="h-10 rounded-xl">
            Concluir
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="access-name" className="text-xs font-medium">
          Nome de exibição
        </Label>
        <Input
          id="access-name"
          disabled={submitting}
          value={values.displayName}
          onChange={(e) => setValues((p) => ({ ...p, displayName: e.target.value }))}
          className="h-11 rounded-xl"
        />
        {errors.displayName && <p className="text-xs text-destructive">{errors.displayName}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="access-email" className="text-xs font-medium">
          E-mail de login
        </Label>
        <Input
          id="access-email"
          type="email"
          disabled={submitting}
          value={values.email}
          onChange={(e) => setValues((p) => ({ ...p, email: e.target.value }))}
          placeholder="tutor@exemplo.com"
          className="h-11 rounded-xl"
        />
        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="access-pass" className="text-xs font-medium">
            Senha provisória
          </Label>
          <button
            type="button"
            onClick={() =>
              setValues((p) => ({ ...p, temporaryPassword: generateStrongPassword() }))
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            <RefreshCw className="size-3" />
            <span>Gerar nova</span>
          </button>
        </div>
        <Input
          id="access-pass"
          disabled={submitting}
          value={values.temporaryPassword}
          onChange={(e) => setValues((p) => ({ ...p, temporaryPassword: e.target.value }))}
          className="h-11 rounded-xl font-mono text-xs"
        />
        {errors.temporaryPassword && (
          <p className="text-xs text-destructive">{errors.temporaryPassword}</p>
        )}
      </div>

      {submitError && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{submitError}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={() => onOpenChange(false)}
          className="h-10 rounded-xl"
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting} className="h-10 px-5 rounded-xl">
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Provisionando...</span>
            </>
          ) : (
            "Criar acesso"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TutorAccessDialog({
  open,
  onOpenChange,
  tutor,
  onCreated,
}: TutorAccessDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4.5 text-primary" />
            <span>Criar acesso individual</span>
          </DialogTitle>
          <DialogDescription>
            Cria a conta de acesso individual do tutor (sem encerrar sua sessão atual) com
            visualização restrita aos próprios cães.
          </DialogDescription>
        </DialogHeader>

        {open && tutor && (
          <TutorAccessBody
            key={tutor.id}
            tutor={tutor}
            onOpenChange={onOpenChange}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
