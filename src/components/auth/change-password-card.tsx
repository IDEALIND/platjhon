"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "@/lib/validators/auth";
import { getFirebaseAuthErrorMessage, useAuth } from "@/components/auth/auth-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ChangePasswordCard() {
  const { changePassword } = useAuth();
  const [values, setValues] = React.useState<ChangePasswordFormValues>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof ChangePasswordFormValues, string>>
  >({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccess(false);

    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof ChangePasswordFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ChangePasswordFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await changePassword(parsed.data.currentPassword, parsed.data.newPassword);
      setValues({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setSuccess(true);
    } catch (err) {
      setSubmitError(getFirebaseAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-primary">
          <KeyRound className="size-4.5" />
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground">
            Alterar senha de acesso
          </h2>
          <p className="text-xs text-muted-foreground">
            Confirme sua senha atual por segurança antes de definir uma nova senha de acesso.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4 max-w-lg">
        <div className="space-y-1.5">
          <Label htmlFor="current-password" className="text-xs font-medium">
            Senha atual
          </Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            disabled={submitting}
            value={values.currentPassword}
            onChange={(e) => setValues((p) => ({ ...p, currentPassword: e.target.value }))}
            className="h-11 rounded-xl bg-background/60"
          />
          {errors.currentPassword && (
            <p className="text-xs text-destructive">{errors.currentPassword}</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-password" className="text-xs font-medium">
              Nova senha
            </Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              disabled={submitting}
              value={values.newPassword}
              onChange={(e) => setValues((p) => ({ ...p, newPassword: e.target.value }))}
              className="h-11 rounded-xl bg-background/60"
            />
            {errors.newPassword && <p className="text-xs text-destructive">{errors.newPassword}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-new-password" className="text-xs font-medium">
              Confirmar nova senha
            </Label>
            <Input
              id="confirm-new-password"
              type="password"
              autoComplete="new-password"
              disabled={submitting}
              value={values.confirmPassword}
              onChange={(e) => setValues((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="h-11 rounded-xl bg-background/60"
            />
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">{errors.confirmPassword}</p>
            )}
          </div>
        </div>

        {submitError && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle className="size-4" />
            <AlertTitle className="text-xs font-semibold">Erro na atualização</AlertTitle>
            <AlertDescription className="text-xs">{submitError}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-primary/25 bg-sage-soft/75 rounded-xl">
            <CheckCircle2 className="size-4 text-primary" />
            <AlertTitle className="text-xs font-semibold text-primary">Senha atualizada</AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              Sua senha foi alterada com segurança.
            </AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={submitting} className="h-10 px-5 rounded-xl">
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Atualizando...</span>
            </>
          ) : (
            <span>Atualizar senha</span>
          )}
        </Button>
      </form>
    </section>
  );
}
