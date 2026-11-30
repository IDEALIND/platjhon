"use client";

import * as React from "react";
import { BellRing, CheckCircle2, Loader2 } from "lucide-react";
import {
  fetchNotificationPreferences,
  registerWebPushDevice,
  saveNotificationPreferences,
} from "@/modules/notifications/notifications-service";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

interface PrefState {
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  appointmentReminders: boolean;
  taskReminders: boolean;
  videoFeedbackAlerts: boolean;
  reviewAlerts: boolean;
}

const DEFAULT_PREFS: PrefState = {
  emailEnabled: true,
  pushEnabled: true,
  inAppEnabled: true,
  appointmentReminders: true,
  taskReminders: true,
  videoFeedbackAlerts: true,
  reviewAlerts: true,
};

const PREF_ITEMS: {
  key: keyof PrefState;
  label: string;
  description: string;
}[] = [
  {
    key: "inAppEnabled",
    label: "Notificações internas no painel",
    description: "Exibe alertas na central de notificações em tempo real.",
  },
  {
    key: "pushEnabled",
    label: "Alertas Push (Web / PWA)",
    description: "Receba avisos no navegador ou aplicativo instalado via FCM.",
  },
  {
    key: "emailEnabled",
    label: "Resumos e avisos por e-mail",
    description: "Envia confirmações críticas e resumos operacionais.",
  },
  {
    key: "appointmentReminders",
    label: "Atualizações de agenda",
    description: "Confirmações, reagendamentos e novos pedidos de atendimento.",
  },
  {
    key: "taskReminders",
    label: "Lembretes de tarefas",
    description: "Novas missões diárias, entregas e feedback do adestrador.",
  },
  {
    key: "videoFeedbackAlerts",
    label: "Retorno de vídeos privados",
    description: "Avisa quando um vídeo enviado for assistido e comentado.",
  },
  {
    key: "reviewAlerts",
    label: "Avaliações pós-atendimento",
    description: "Notifica respostas e registros de avaliação do adestrador.",
  },
];

export function NotificationPreferencesCard({
  orgId,
  userId,
}: {
  orgId: string | null;
  userId: string | null;
}) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [isNew, setIsNew] = React.useState(true);
  const [prefs, setPrefs] = React.useState<PrefState>(DEFAULT_PREFS);
  const [saving, setSaving] = React.useState(false);
  const [enablingPush, setEnablingPush] = React.useState(false);
  const [savedMessage, setSavedMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const queryKey = orgId && userId ? `${orgId}:${userId}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !userId) return;
    let active = true;

    fetchNotificationPreferences({ userId })
      .then((record) => {
        if (!active) return;
        if (record) {
          setIsNew(false);
          setPrefs({
            emailEnabled: Boolean(record.emailEnabled),
            pushEnabled: Boolean(record.pushEnabled),
            inAppEnabled: Boolean(record.inAppEnabled),
            appointmentReminders: record.appointmentReminders ?? true,
            taskReminders: record.taskReminders ?? true,
            videoFeedbackAlerts: record.videoFeedbackAlerts ?? true,
            reviewAlerts: record.reviewAlerts ?? true,
          });
        } else {
          setIsNew(true);
          setPrefs(DEFAULT_PREFS);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar suas preferências de notificação."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, userId]);

  async function handleSave() {
    if (!orgId || !userId) return;
    setSaving(true);
    setError(null);
    setSavedMessage(null);
    try {
      await saveNotificationPreferences({
        orgId,
        userId,
        isNew,
        values: prefs,
      });
      setIsNew(false);
      setSavedMessage("Preferências de notificação salvas com sucesso.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar suas preferências."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRegisterPush() {
    if (!orgId || !userId) return;
    setEnablingPush(true);
    setError(null);
    setSavedMessage(null);
    try {
      const res = await registerWebPushDevice({ orgId, userId });
      if (res.ok) {
        setSavedMessage(res.message);
      } else {
        setError(res.message);
      }
    } finally {
      setEnablingPush(false);
    }
  }

  return (
    <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Preferências de Notificações e Push
          </h2>
          <p className="text-xs text-muted-foreground">
            Escolha como deseja receber alertas de atendimentos, tarefas, vídeos e avaliações.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={enablingPush || !orgId || !userId}
          onClick={() => void handleRegisterPush()}
          className="h-9 rounded-xl text-xs shrink-0"
        >
          {enablingPush ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <BellRing className="size-3.5 text-primary" />
          )}
          <span>Ativar Push neste dispositivo</span>
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-44 rounded-xl" />
      ) : (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            {PREF_ITEMS.map((item) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5"
              >
                <div className="space-y-0.5">
                  <Label
                    htmlFor={`pref-${item.key}`}
                    className="text-xs font-medium text-foreground cursor-pointer"
                  >
                    {item.label}
                  </Label>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <Switch
                  id={`pref-${item.key}`}
                  checked={prefs[item.key]}
                  disabled={saving}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, [item.key]: Boolean(checked) }))
                  }
                />
              </div>
            ))}
          </div>

          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          {savedMessage && (
            <Alert className="border-primary/25 bg-sage-soft/75 rounded-xl">
              <CheckCircle2 className="size-4 text-primary" />
              <AlertTitle className="text-xs font-semibold text-primary">
                Configuração atualizada
              </AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground">
                {savedMessage}
              </AlertDescription>
            </Alert>
          )}

          <div>
            <Button
              type="button"
              disabled={saving || !orgId || !userId}
              onClick={() => void handleSave()}
              className="h-10 px-5 rounded-xl"
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                "Salvar preferências"
              )}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
