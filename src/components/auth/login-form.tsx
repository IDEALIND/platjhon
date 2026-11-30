"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { loginSchema, type LoginFormValues } from "@/lib/validators/auth";
import {
  getDefaultRouteForRole,
  getFirebaseAuthErrorMessage,
  useAuth,
} from "@/components/auth/auth-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({
  allowFirstAccess = false,
}: {
  allowFirstAccess?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn } = useAuth();

  const [values, setValues] = React.useState<LoginFormValues>({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Partial<Record<keyof LoginFormValues, string>>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof LoginFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof LoginFormValues;
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const session = await signIn(parsed.data.email, parsed.data.password);
      if (!session.role || !session.orgId) {
        router.push("/primeiro-acesso?vinculo=pendente");
        router.refresh();
        return;
      }

      const nextPath = searchParams.get("next");
      const defaultPath = getDefaultRouteForRole(session.role);
      const canUseNext =
        nextPath &&
        ((session.role === "tutor" && nextPath.startsWith("/tutor")) ||
          ((session.role === "owner" || session.role === "trainer") &&
            nextPath.startsWith("/admin")));

      router.push(canUseNext ? nextPath : defaultPath);
      router.refresh();
    } catch (error) {
      setSubmitError(getFirebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      <div className="space-y-1.5 sm:space-y-2">
        <div className="inline-flex items-center gap-2">
          <span className="h-px w-6 bg-[#C6A64B]" aria-hidden="true" />
          <span className="text-[10.5px] font-semibold tracking-[0.2em] uppercase text-[#17251A]/75">
            Portal de Acesso
          </span>
        </div>
        <h2 className="font-heading text-[22px] min-[360px]:text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-[#080A08]">
          Acessar plataforma
        </h2>
        <p className="text-xs min-[360px]:text-sm text-[#17251A]/75 leading-relaxed">
          Entre com seu e-mail e senha individuais para acessar o painel administrativo ou a área do tutor.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full min-w-0 rounded-2xl border border-[#17251A]/12 bg-white p-4 sm:p-7 shadow-[0_14px_40px_-18px_rgba(8,10,8,0.16)] space-y-4 sm:space-y-5"
      >
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-semibold text-[#080A08]">
            E-mail
          </Label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#17251A]/50" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              disabled={submitting}
              value={values.email}
              onChange={(event) => setValues((prev) => ({ ...prev, email: event.target.value }))}
              placeholder="nome@exemplo.com"
              aria-invalid={Boolean(errors.email)}
              className="w-full min-w-0 pl-10 h-12 rounded-xl border-[#17251A]/15 bg-[#F5F5F2]/65 text-sm text-[#080A08] placeholder:text-[#17251A]/40 focus-visible:border-[#17251A] focus-visible:ring-[#C6A64B]/30"
            />
          </div>
          {errors.email && (
            <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <Label htmlFor="password" className="text-xs font-semibold text-[#080A08]">
              Senha
            </Label>
            <Link
              href="/recuperar-senha"
              className="text-xs font-medium text-[#17251A] hover:text-[#080A08] hover:underline underline-offset-4"
            >
              Esqueceu a senha?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#17251A]/50" />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={submitting}
              value={values.password}
              onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              className="w-full min-w-0 pl-10 pr-12 h-12 rounded-xl border-[#17251A]/15 bg-[#F5F5F2]/65 text-sm text-[#080A08] placeholder:text-[#17251A]/40 focus-visible:border-[#17251A] focus-visible:ring-[#C6A64B]/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex size-9 items-center justify-center rounded-lg text-[#17251A]/55 hover:text-[#080A08] hover:bg-[#17251A]/5 transition-colors"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{errors.password}</span>
            </p>
          )}
        </div>

        {submitError && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertCircle className="size-4" />
            <AlertTitle className="text-xs font-semibold">Erro ao autenticar</AlertTitle>
            <AlertDescription className="text-xs">{submitError}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="w-full h-12 rounded-xl bg-[#101A10] hover:bg-[#17251A] text-[#F5F5F2] border border-[#C6A64B]/40 text-xs sm:text-sm font-bold tracking-[0.1em] uppercase shadow-[0_10px_24px_-10px_rgba(8,10,8,0.45)] transition-all duration-200"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin text-[#D8BD75]" />
              <span>Autenticando...</span>
            </>
          ) : (
            <>
              <span>Entrar</span>
              <ArrowRight className="size-4 text-[#D8BD75]" />
            </>
          )}
        </Button>
      </form>

      {allowFirstAccess && (
        <div className="rounded-xl border border-[#17251A]/15 bg-white/80 px-4 py-3.5 text-xs text-[#17251A]/75 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>Primeiro acesso do proprietário da plataforma?</span>
          <Link
            href="/primeiro-acesso"
            className="font-semibold text-[#101A10] hover:underline underline-offset-4 whitespace-nowrap"
          >
            Inicializar organização
          </Link>
        </div>
      )}
    </div>
  );
}
