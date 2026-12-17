import { getFirebaseAuth } from "@/lib/firebase/client";
import { callServerApi } from "@/lib/firebase/server-api";
import type {
  ContractDraftInput,
  ContractImageConsent,
  ContractRecord,
} from "@/types/contracts";

export async function fetchContractsList(): Promise<ContractRecord[]> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return [];
  const token = await user.getIdToken();
  const res = await fetch("/api/server/contracts", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  const payload = (await res.json().catch(() => ({}))) as {
    items?: ContractRecord[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || "Não foi possível carregar os contratos.");
  }
  return payload.items ?? [];
}

export async function createContractViaServer(
  data: ContractDraftInput
): Promise<ContractRecord> {
  const res = await callServerApi<{ contract: ContractRecord }>(
    "/api/server/contracts",
    {
      action: "create",
      ...data,
    }
  );
  return res.contract;
}

export async function updateContractViaServer(
  contractId: string,
  data: ContractDraftInput
): Promise<ContractRecord> {
  const res = await callServerApi<{ contract: ContractRecord }>(
    "/api/server/contracts",
    {
      action: "update",
      contractId,
      ...data,
    }
  );
  return res.contract;
}

export async function signContractViaServer(params: {
  contractId: string;
  clientSignedName: string;
  clientSignedCpf?: string;
  clientSignatureDataUrl?: string | null;
  imageUsageAuthorized?: ContractImageConsent;
}): Promise<ContractRecord> {
  const res = await callServerApi<{ contract: ContractRecord }>(
    "/api/server/contracts",
    {
      action: "sign",
      ...params,
    }
  );
  return res.contract;
}

export async function deleteContractViaServer(contractId: string): Promise<void> {
  await callServerApi("/api/server/contracts", {
    action: "delete",
    contractId,
  });
}
