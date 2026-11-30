import type { Timestamp } from "firebase/firestore";

export type ExerciseDifficulty = "beginner" | "intermediate" | "advanced";

export type TrainingPlanStatus =
  | "draft"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export type PlanExerciseStatus =
  | "pending"
  | "in_progress"
  | "mastered"
  | "archived";

export interface ExerciseCategoryRecord {
  id: string;
  organizationId: string;
  name: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
  orderIndex?: number | null;
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExerciseRecord {
  id: string;
  organizationId: string;
  categoryId: string;
  title: string;
  summary?: string | null;
  instructions?: string | null;
  difficulty?: ExerciseDifficulty | null;
  durationMinutes?: number | null;
  imageUrl?: string | null;
  imagePath?: string | null;
  videoUrl?: string | null;
  videoPath?: string | null;
  steps?: string[] | null;
  tags?: string[] | null;
  isActive: boolean;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TrainingPlanRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  title: string;
  goalSummary?: string | null;
  status: TrainingPlanStatus;
  progressPercent?: number | null;
  totalExercises?: number | null;
  completedExercises?: number | null;
  startDate?: Timestamp | null;
  targetEndDate?: Timestamp | null;
  notes?: string | null;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PlanExerciseRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  planId: string;
  exerciseId: string;
  title?: string | null;
  instructions?: string | null;
  orderIndex: number;
  targetReps?: number | null;
  completedReps?: number | null;
  frequencyLabel?: string | null;
  status: PlanExerciseStatus;
  createdByUid?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExerciseCompletionRecord {
  id: string;
  organizationId: string;
  tutorId: string;
  dogId: string;
  planId: string;
  planExerciseId: string;
  exerciseId?: string | null;
  recordedByUid: string;
  recordedByRole?: "owner" | "trainer" | "tutor" | null;
  notes?: string | null;
  durationMinutes?: number | null;
  rating?: number | null;
  completedAt: Timestamp;
  createdAt?: Timestamp | null;
}

export interface StarterCommandTemplate {
  slug: "senta" | "deita" | "fica" | "junto" | "vem";
  categoryName: string;
  categoryDescription: string;
  title: string;
  summary: string;
  difficulty: ExerciseDifficulty;
  durationMinutes: number;
  steps: string[];
  tags: string[];
  instructions: string;
}

export const STARTER_COMMAND_LIBRARY: StarterCommandTemplate[] = [
  {
    slug: "senta",
    categoryName: "Obediência Básica",
    categoryDescription: "Comandos fundamentais de atenção, postura e comunicação clara.",
    title: "Comando Senta",
    summary:
      "Ensina o cão a sentar com calma ao sinal verbal e gestual antes de ganhar recompensas, passar por portas ou receber a guia.",
    difficulty: "beginner",
    durationMinutes: 10,
    steps: [
      "Fique em pé diante do cão segurando um petisco próximo ao focinho.",
      "Mova a mão lentamente para cima e levemente para trás da cabeça do cão.",
      "No instante em que o quadril tocar o chão, marque com 'Muito bem' e recompense.",
      "Após 5 repetições fluidas, associe a palavra 'Senta' logo antes do gesto.",
      "Finalize liberando o cão com um sinal consistente de término ('Ok').",
    ],
    tags: ["3x ao dia", "5 a 8 repetições", "Reforço positivo"],
    instructions:
      "Objetivo: criar resposta imediata e postura relaxada sem pressão física.\n\nFrequência e repetições: sessões curtas de 5 a 8 repetições, 2 a 3 vezes ao dia.\n\nCuidados: nunca empurre a garupa do cão com a mão; caso ele recue ou pule, reduza a altura do petisco e reinicie com calma.",
  },
  {
    slug: "deita",
    categoryName: "Obediência Básica",
    categoryDescription: "Comandos fundamentais de atenção, postura e comunicação clara.",
    title: "Comando Deita",
    summary:
      "Promove relaxamento físico e controle em ambientes sociais, restaurantes ou momentos de espera com a família.",
    difficulty: "beginner",
    durationMinutes: 10,
    steps: [
      "Parta da posição sentado para facilitar o movimento natural dos cotovelos.",
      "Conduza o petisco do focinho em linha vertical até o chão, entre as patas dianteiras.",
      "Afaste levemente a mão para frente pelo piso quando o cão abaixar o peito.",
      "Marque e entregue a recompensa entre as patas para estimular permanência.",
      "Introduza a palavra 'Deita' apenas quando o cão já acompanhar o gesto com fluidez.",
    ],
    tags: ["2x ao dia", "5 repetições", "Relaxamento"],
    instructions:
      "Objetivo: ensinar o cão a deitar de forma voluntária e tranquila.\n\nFrequência e repetições: 5 repetições por sessão, 2 vezes ao dia em piso confortável (evite pisos muito escorregadios no início).\n\nCuidados: respeite cães com sensibilidade articular e encerre antes do cansaço mental.",
  },
  {
    slug: "fica",
    categoryName: "Autocontrole e Impulsos",
    categoryDescription: "Exercícios de permanência, foco e controle emocional frente a estímulos.",
    title: "Comando Fica",
    summary:
      "Desenvolve autocontrole e segurança para que o cão permaneça na posição orientada mesmo com distância ou movimentação.",
    difficulty: "intermediate",
    durationMinutes: 12,
    steps: [
      "Peça 'Senta' ou 'Deita' em local com poucas distrações.",
      "Mostre a palma da mão aberta na altura do peito com a voz firme e calma: 'Fica'.",
      "Aguarde apenas 2 segundos, marque e entregue a recompensa ainda na posição.",
      "Evolua dando 1 passo atrás, retornando sempre até o cão para recompensar.",
      "Aumente gradualmente primeiro a duração, depois a distância e por último distrações.",
    ],
    tags: ["2x ao dia", "4 a 6 repetições", "Autocontrole"],
    instructions:
      "Objetivo: fortalecer paciência e previsibilidade sem ansiedade.\n\nFrequência e repetições: 4 a 6 repetições curtas por treino, variando entre 3 e 20 segundos.\n\nCuidados: não chame o cão para recompensar do outro lado nas primeiras semanas; sempre volte até ele para evitar antecipação.",
  },
  {
    slug: "junto",
    categoryName: "Passeio e Condução",
    categoryDescription: "Técnicas para passeios equilibrados sem tracionar a guia e com foco no tutor.",
    title: "Comando Junto (Passeio na Guia)",
    summary:
      "Estrutura caminhada alinhada ao lado do condutor mantendo a guia frouxa em formato de 'J' e atenção ao ritmo do tutor.",
    difficulty: "intermediate",
    durationMinutes: 15,
    steps: [
      "Comece em corredor ou quintal calmo com guia de 1,5m a 2m sem tensão.",
      "Posicione o cão ao seu lado esquerdo, premie sempre na linha da sua coxa.",
      "Dê 2 ou 3 passos anunciando 'Junto' em tom animado e recompense em movimento.",
      "Se o cão tensionar a guia, pare imediatamente e só retome ao obter foco e guia frouxa.",
      "Alterne mudanças suaves de direção para manter o engajamento do cão.",
    ],
    tags: ["Diário no passeio", "Sessões de 10 min", "Guia frouxa"],
    instructions:
      "Objetivo: transformar o passeio em cooperação prazerosa e segura sem puxões.\n\nFrequência e repetições: pratique 5 a 10 minutos no início de cada passeio diário.\n\nCuidados: jamais dê trancos na guia; prefira peitoral adequado ou guia bem ajustada conforme orientação do adestrador.",
  },
  {
    slug: "vem",
    categoryName: "Chamado e Segurança",
    categoryDescription: "Comandos essenciais de retorno rápido e segurança em ambientes abertos.",
    title: "Comando Vem (Chamado Confiável)",
    summary:
      "Constrói retorno entusiástico e imediato ao chamado do tutor, aumentando a segurança dentro e fora de casa.",
    difficulty: "beginner",
    durationMinutes: 10,
    steps: [
      "Inicie em ambiente fechado ou com guia longa de 5 metros.",
      "Chame o nome do cão seguido de 'Vem' em tom alegre e dê dois passos para trás.",
      "Quando o cão correr até você, toque suavemente a coleira antes de recompensar.",
      "Ofereça recompensa de alto valor e elogios genuínos por alguns segundos.",
      "Nunca associe 'Vem' a broncas ou atividades desagradáveis para o cão.",
    ],
    tags: ["2x ao dia", "5 repetições", "Segurança"],
    instructions:
      "Objetivo: garantir que voltar até o tutor seja sempre a melhor escolha do ambiente.\n\nFrequência e repetições: 5 chamados positivos por dia em diferentes cômodos.\n\nCuidados: só solte a guia em áreas totalmente cercadas; nunca chame usando 'Vem' para dar bronca ou encerrar brincadeira bruscamente.",
  },
];
