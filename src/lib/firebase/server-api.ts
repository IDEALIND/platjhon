import { getFirebaseAuth } from "@/lib/firebase/client";

export async function callServerApi<TResponse = Record<string, unknown>>(
  path: string,
  body?: unknown,
  options?: { idToken?: string }
): Promise<TResponse> {
  const token =
    options?.idToken ?? (await getFirebaseAuth().currentUser?.getIdToken());
  if (!token) {
    throw new Error("Sessão não autenticada. Faça login novamente.");
  }

  const response = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body !== undefined ? JSON.stringify(body) : "{}",
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & TResponse;

  if (!response.ok) {
    throw new Error(payload.error || "Erro ao executar operação no servidor.");
  }

  return payload;
}

export async function notifyDomainEvent(
  eventType: string,
  entityId: string
): Promise<void> {
  await callServerApi("/api/server/events/notify", { eventType, entityId }).catch(
    () => {
      // Falha silenciosa em notificação auxiliar para não impedir a gravação principal
    }
  );
}
