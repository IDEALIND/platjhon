"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, UserCircle2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { NotificationPreferencesCard } from "@/modules/notifications/components/notification-preferences-card";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateRecife, formatPhoneBr } from "@/lib/utils/formatters";
import {
  tutorSelfContactSchema,
  type TutorSelfContactValues,
} from "@/lib/validators/crm";
import { fetchTutorById, updateTutorContactSelf } from "@/modules/crm/crm-service";
import type { TutorRecord } from "@/types/crm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export function TutorProfileView() {
  const { user, claims } = useAuth();
  const tutorId = claims.tutorId;

  const [tutor, setTutor] = React.useState<TutorRecord | null>(null);
  const [values, setValues] = React.useState<TutorSelfContactValues>({
    phone: "",
    whatsapp: "",
    address: "",
  });
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const loading = Boolean(tutorId) && resolvedKey !== tutorId;

  React.useEffect(() => {
    if (!tutorId) return;
    let active = true;

    fetchTutorById(tutorId)
      .then((data) => {
        if (active && data) {
          setTutor(data);
          setValues({
            phone: data.phone ?? "",
            whatsapp: data.whatsapp ?? "",
            address: data.address ?? "",
          });
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Erro ao carregar seus dados.");
        }
      })
      .finally(() => {
        if (active) setResolvedKey(tutorId);
      });

    return () => {
      active = false;
    };
  }, [tutorId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tutorId) return;
    setError(null);
    setSaved(false);

    const parsed = tutorSelfContactSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dados inválidos.");
      return;
    }

    setSaving(true);
    try {
      await updateTutorContactSelf({ tutorId, data: parsed.data });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar seu contato.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meu Perfil"
        description="Mantenha seus dados de contato atualizados e gerencie a segurança da sua senha."
        breadcrumbs={[{ label: "Início", href: "/tutor" }, { label: "Perfil" }]}
      />

      {loading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-primary">
              <UserCircle2 className="size-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                {tutor?.name || user?.displayName || "Dados do tutor"}
              </h2>
              <p className="text-xs text-muted-foreground">
                E-mail: {tutor?.email || user?.email || "—"}
                {tutor?.createdAt ? ` · Cadastrado em ${formatDateRecife(tutor.createdAt)}` : ""}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="self-whatsapp" className="text-xs font-medium">
                  WhatsApp
                </Label>
                <Input
                  id="self-whatsapp"
                  disabled={saving || !tutorId}
                  value={values.whatsapp ?? ""}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, whatsapp: formatPhoneBr(e.target.value) }))
                  }
                  placeholder="(81) 99999-9999"
                  className="h-11 rounded-xl bg-background/60"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="self-phone" className="text-xs font-medium">
                  Telefone
                </Label>
                <Input
                  id="self-phone"
                  disabled={saving || !tutorId}
                  value={values.phone ?? ""}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, phone: formatPhoneBr(e.target.value) }))
                  }
                  placeholder="(81) 3333-3333"
                  className="h-11 rounded-xl bg-background/60"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="self-address" className="text-xs font-medium">
                  Endereço
                </Label>
                <Input
                  id="self-address"
                  disabled={saving || !tutorId}
                  value={values.address ?? ""}
                  onChange={(e) => setValues((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Rua, número, complemento e bairro"
                  className="h-11 rounded-xl bg-background/60"
                />
              </div>
            </div>

            {error && (
              <Alert variant="destructive" className="rounded-xl">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            {saved && (
              <Alert className="border-primary/25 bg-sage-soft/75 rounded-xl">
                <CheckCircle2 className="size-4 text-primary" />
                <AlertTitle className="text-xs font-semibold text-primary">
                  Contato atualizado
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground">
                  Seus dados de contato foram atualizados com sucesso.
                </AlertDescription>
              </Alert>
            )}

            <Button type="submit" disabled={saving || !tutorId} className="h-10 px-5 rounded-xl">
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                "Salvar contato"
              )}
            </Button>
          </form>
        </section>
      )}

      <NotificationPreferencesCard orgId={claims.orgId} userId={user?.uid ?? null} />

      <ChangePasswordCard />
    </div>
  );
}
