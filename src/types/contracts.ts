export type ContractPaymentMethod = "cash" | "installments" | "";
export type ContractImageConsent = "yes" | "no" | "";
export type ContractStatus = "pending_signature" | "signed";

export interface ContractRecord {
  id: string;
  organizationId: string;
  tutorId?: string | null;
  dogId?: string | null;

  // Contratado (dados oficiais editáveis)
  contractorName: string;
  contractorDocument: string;
  contractorAddress: string;
  contractorContact: string;

  // Contratante (campos preenchíveis)
  clientName: string;
  clientCpf: string;
  clientAddress: string;
  clientContact: string;

  // Animal (campos preenchíveis)
  dogName: string;
  dogBreed: string;
  dogAge: string;
  dogSex: string;
  dogHealth: string;

  // Prazo, valor e pagamento (campos preenchíveis)
  sessionsCount: string;
  startDate: string;
  totalValue: string;
  paymentMethod: ContractPaymentMethod;
  installmentsCount: string;
  installmentValue: string;
  imageUsageAuthorized: ContractImageConsent;
  cityAndDate: string;

  // Assinatura
  status: ContractStatus;
  clientSignatureDataUrl?: string | null;
  clientSignedName?: string | null;
  clientSignedCpf?: string | null;
  signedAtIso?: string | null;

  createdByUid: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export type ContractDraftInput = Omit<
  ContractRecord,
  | "id"
  | "organizationId"
  | "status"
  | "clientSignatureDataUrl"
  | "clientSignedName"
  | "clientSignedCpf"
  | "signedAtIso"
  | "createdByUid"
  | "createdAtIso"
  | "updatedAtIso"
>;

export const DEFAULT_CONTRACTOR_INFO = {
  contractorName: "Jonathas Wilson Araujo Batista",
  contractorDocument: "57.410.877/0001-78",
  contractorAddress:
    "Rua Setenta e sete, nº 12, Parque Capibaribe, São Lourenço da Mata/PE",
  contractorContact: "jonathaswilson0@gmail.com · (81) 98155-3143",
} as const;

export const CONTRACT_DEFAULT_CITY = "São Lourenço da Mata/PE";

export function formatContractCityAndDate(date: Date = new Date()): string {
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const dateStr = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Recife",
  }).format(safeDate);
  return `${CONTRACT_DEFAULT_CITY}, ${dateStr}`;
}
