"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, BellRing, Check, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  fetchUserNotifications,
  markNotificationAsRead,
  registerWebPushDevice,
} from "@/modules/notifications/notifications-service";
import type { NotificationRecord } from "@/types/videos-notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

export function NotificationsCenterPanel({
  orgId,
  userId,
  onNavigate,
}: {
  orgId: string | null;
  userId: string;
  onNavigate?: () => void;
}) {
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [items, setItems] = React.useState<NotificationRecord[]>([]);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [pushMessage, setPushMessage] = React.useState<string | null>(null);
  const [enablingPush, setEnablingPush] = React.useState(false);

  const queryKey = orgId ? `${orgId}:${userId}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    fetchUserNotifications({ orgId, userId })
      .then((list) => {
        if (active) setItems(list);
      })
      .catch(() => {
        // Falha silenciosa se ainda não houver coleção populada
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId, userId]);

  async function handleEnablePush() {
    if (!orgId) return;
    setEnablingPush(true);
    try {
      const res = await registerWebPushDevice({ orgId, userId });
      setPushMessage(res.message);
    } finally {
      setEnablingPush(false);
    }
  }

  async function handleRead(item: NotificationRecord) {
    if (item.read) return;
    await markNotificationAsRead(item.id);
    setRefreshTick((n) => n + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/25 p-3">
        <div className="text-xs">
          <p className="font-medium text-foreground">Alertas em tempo real</p>
          <p className="text-[11px] text-muted-foreground">
            Ative notificações neste dispositivo via PWA / FCM.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={enablingPush || !orgId}
          onClick={() => void handleEnablePush()}
          className="h-8 rounded-lg text-xs"
        >
          {enablingPush ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <BellRing className="size-3.5 text-primary" />
          )}
          <span>Ativar Push</span>
        </Button>
      </div>

      {pushMessage && (
        <p className="text-xs text-primary bg-sage-soft/50 rounded-xl px-3 py-2">
          {pushMessage}
        </p>
      )}

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          compact
          title="Nenhuma notificação ainda"
          description="Avisos de agendamentos, tarefas, avaliações e vídeos aparecerão aqui em tempo real."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={cn(
                "rounded-xl border p-3 text-xs space-y-1.5 transition-colors",
                n.read
                  ? "border-border bg-background/60 opacity-80"
                  : "border-primary/30 bg-sage-soft/35"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-foreground">{n.title}</p>
                {!n.read && (
                  <Badge className="rounded-full text-[9px] px-1.5 py-0">
                    Nova
                  </Badge>
                )}
              </div>
              {n.body && (
                <p className="text-muted-foreground leading-relaxed">{n.body}</p>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                <span>{formatDateTimeRecife(n.createdAt)}</span>
                <div className="flex items-center gap-2">
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => {
                        void handleRead(n);
                        onNavigate?.();
                      }}
                      className="font-medium text-primary hover:underline"
                    >
                      Abrir
                    </Link>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void handleRead(n)}
                      className="inline-flex items-center gap-1 text-foreground hover:text-primary"
                    >
                      <Check className="size-3" />
                      <span>Marcar lida</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
