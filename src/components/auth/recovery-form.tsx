"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import { recoverySchema } from "@/lib/validators/auth";
import { getFirebaseAuthErrorMessage, useAuth } from "@/components/auth/auth-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RecoveryForm() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = recoverySchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Informe um e-mail válido.");
      setSubmitted(false);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      await sendPasswordReset(parsed.data.email);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(getFirebaseAuthErrorMessage(err));
      setSubmitted(false);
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

        <h2 className="font-heading text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground">
          Recuperar senha
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Informe o e-mail vinculado à sua conta para receber as instruções de redefinição de senha.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="recovery-email" className="text-xs font-medium text-foreground">
            E-mail cadastrado
          </Label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              id="recovery-email"
              name="email"
              type="email"
              autoComplete="email"
              disabled={submitting}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nome@exemplo.com"
              aria-invalid={Boolean(error)}
              className="pl-10 h-11 rounded-xl bg-background/60"
            />
          </div>
          {error && (
            <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </div>

        {submitError && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle className="size-4" />
            <AlertTitle className="text-xs font-semibold">Não foi possível enviar</AlertTitle>
            <AlertDescription className="text-xs">{submitError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={submitting} className="w-full h-11 rounded-xl text-sm font-medium">
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Enviando...</span>
            </>
          ) : (
            <>
              <Send className="size-4" />
              <span>Enviar e-mail de redefinição</span>
            </>
          )}
        </Button>

        {submitted && (
          <Alert className="border-primary/25 bg-sage-soft/75 text-foreground rounded-xl">
            <CheckCircle2 className="size-4 text-primary" />
            <AlertTitle className="text-xs font-semibold text-primary">
              Solicitação enviada
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground leading-relaxed">
              Se o e-mail informado estiver cadastrado na plataforma, você receberá um link para
              criar uma nova senha.
            </AlertDescription>
          </Alert>
        )}
      </form>
    </div>
  );
}
