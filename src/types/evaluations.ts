import type { Timestamp } from "firebase/firestore";

export interface EvaluationCriterionRecord {
  id: string;
  organizationId: string;
  templateId?: string | null;
  name: string;
  description?: string | null;
  category?: string | null;
  orderIndex: number;
  minScore?: number | null;
  maxScore?: number | null;
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EvaluationTemplateRecord {
  id: string;
  organizationId: string;
  name: string;
  description?: string | null;
  criteriaIds: string[];
  isDefault?: boolean | null;
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EvaluationScoreEntry {
  criterionId: string;
  criterionName?: string | null;
  score: number;
  notes?: string | null;
}

export interface EvaluationAttachment {
  url?: string | null;
  storagePath: string;
  mediaType: "image" | "video";
  caption?: string | null;
}

export interface BehavioralEvaluationRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  templateId?: string | null;
  templateName?: string | null;
  overallScore: number;
  scores: EvaluationScoreEntry[];
  summary?: string | null;
  recommendations?: string | null;
  attachments?: EvaluationAttachment[] | null;
  evaluatedAt: Timestamp;
  evaluatorUid: string;
  evaluatorName?: string | null;
  createdAt?: Timestamp | null;
}

export const DEFAULT_BEHAVIOR_CRITERIA: Array<{
  slug: string;
  name: string;
  category: string;
  description: string;
}> = [
  {
    slug: "obediencia",
    name: "Obediência",
    category: "Base",
    description: "Atenção ao condutor e adesão às regras do ambiente.",
  },
  {
    slug: "socializacao",
    name: "Socialização",
    category: "Convivência",
    description: "Capacidade de lidar com novos cenários, sons e estímulos.",
  },
  {
    slug: "ansiedade",
    name: "Ansiedade",
    category: "Equilíbrio",
    description: "Estabilidade emocional (5 = calmo e equilibrado, 1 = ansiedade severa).",
  },
  {
    slug: "reatividade",
    name: "Reatividade",
    category: "Autocontrole",
    description: "Controle diante de gatilhos (5 = sem reatividade excessiva).",
  },
  {
    slug: "agressividade",
    name: "Agressividade",
    category: "Segurança",
    description: "Ausência de comportamentos defensivos/ofensivos (5 = seguro e estável).",
  },
  {
    slug: "passeios",
    name: "Passeios",
    category: "Guia",
    description: "Condução tranquila na guia, sem puxões e com foco.",
  },
  {
    slug: "resposta-comandos",
    name: "Resposta aos comandos",
    category: "Obediência",
    description: "Velocidade e consistência de execução dos comandos solicitados.",
  },
  {
    slug: "interacao-pessoas",
    name: "Interação com pessoas",
    category: "Convivência",
    description: "Comportamento equilibrado com familiares e estranhos.",
  },
  {
    slug: "interacao-caes",
    name: "Interação com outros cães",
    category: "Convivência",
    description: "Postura adequada e leitura corporal diante de outros cães.",
  },
  {
    slug: "controle-impulsos",
    name: "Controle de impulsos",
    category: "Autocontrole",
    description: "Capacidade de esperar, frustrar-se e manter calma antes da recompensa.",
  },
];
