"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Building2, Loader2, ShieldCheck, User } from "lucide-react";
import {
  bootstrapOwnerSchema,
  type BootstrapOwnerFormValues,
} from "@/lib/validators/auth";
import { getFirebaseAuthErrorMessage, useAuth } from "@/components/auth/auth-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function BootstrapOwnerForm() {
  const router = useRouter();
  const { user, bootstrapOwner } = useAuth();

  const [values, setValues] = React.useState<BootstrapOwnerFormValues>({
    organizationName: "JHON DOG TRAINER",
    ownerName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof BootstrapOwnerFormValues, string>>
  >({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const effectiveEmail = user?.email || values.email;
  const effectiveOwnerName = values.ownerName || user?.displayName || "";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = bootstrapOwnerSchema.safeParse({
      ...values,
      email: effectiveEmail,
      ownerName: effectiveOwnerName,
    });
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof BootstrapOwnerFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof BootstrapOwnerFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      await bootstrapOwner({
        organizationName: parsed.data.organizationName,
        ownerName: parsed.data.ownerName,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setSubmitError(getFirebaseAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          <span>Voltar ao login</span>
        </Link>

        <h2 className="font-heading text-2xl sm:text-[26px] font-semibold tracking-tight text-foreground">
          Configuração inicial do proprietário
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Crie a conta mestre do proprietário e inicialize sua organização na plataforma com
          permissões verificadas com segurança.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="organizationName" className="text-xs font-medium">
            Nome comercial
          </Label>
          <div className="relative">
            <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              id="organizationName"
              disabled={submitting}
              value={values.organizationName}
              onChange={(e) => setValues((p) => ({ ...p, organizationName: e.target.value }))}
              className="pl-10 h-11 rounded-xl bg-background/60"
            />
          </div>
          {errors.organizationName && (
            <p className="text-xs text-destructive">{errors.organizationName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerName" className="text-xs font-medium">
            Nome do proprietário
          </Label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              id="ownerName"
              disabled={submitting}
              value={effectiveOwnerName}
              onChange={(e) => setValues((p) => ({ ...p, ownerName: e.target.value }))}
              placeholder="Ex.: Jhon Silva"
              className="pl-10 h-11 rounded-xl bg-background/60"
            />
          </div>
          {errors.ownerName && <p className="text-xs text-destructive">{errors.ownerName}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerEmail" className="text-xs font-medium">
            E-mail administrativo
          </Label>
          <Input
            id="ownerEmail"
            type="email"
            disabled={submitting || Boolean(user?.email)}
            value={effectiveEmail}
            onChange={(e) => setValues((p) => ({ ...p, email: e.target.value }))}
            placeholder="admin@jhondogtrainer.com"
            className="h-11 rounded-xl bg-background/60"
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ownerPassword" className="text-xs font-medium">
              Senha
            </Label>
            <Input
              id="ownerPassword"
              type="password"
              disabled={submitting}
              value={values.password}
              onChange={(e) => setValues((p) => ({ ...p, password: e.target.value }))}
              placeholder="Mínimo 8 caracteres"
              className="h-11 rounded-xl bg-background/60"
            />
            {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ownerConfirmPassword" className="text-xs font-medium">
              Confirmar senha
            </Label>
            <Input
              id="ownerConfirmPassword"
              type="password"
              disabled={submitting}
              value={values.confirmPassword}
              onChange={(e) => setValues((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder="Repita a senha"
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
            <AlertTitle className="text-xs font-semibold">Erro ao inicializar</AlertTitle>
            <AlertDescription className="text-xs">{submitError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={submitting} className="w-full h-11 rounded-xl">
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Inicializando organização...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="size-4" />
              <span>Criar organização e acessar painel</span>
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
