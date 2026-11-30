import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Award,
  BarChart3,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Dog,
  Dumbbell,
  History,
  Home,
  LayoutDashboard,
  MessageSquareHeart,
  PawPrint,
  Settings,
  Sparkles,
  UserCircle2,
  Users,
  Video,
} from "lucide-react";

export type NavGroup = "Operação" | "Acompanhamento" | "Gestão";

export interface AppNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  description: string;
  icon: LucideIcon;
  group?: NavGroup;
  stageTag: string;
  collections?: string[];
  mobilePrimary?: boolean;
}

export const ADMIN_NAV_ITEMS: AppNavItem[] = [
  {
    id: "admin-dashboard",
    label: "Painel Geral",
    href: "/admin",
    description: "Indicadores reais, agenda do dia, atividades e pendências.",
    icon: LayoutDashboard,
    group: "Operação",
    stageTag: "Etapa 1 / 10",
    collections: ["tutors", "dogs", "appointments", "taskAssignments", "videoSubmissions", "trainingPlans", "trainerReviews"],
  },
  {
    id: "admin-agenda",
    label: "Agenda",
    href: "/admin/agenda",
    description: "Disponibilidade, solicitações, confirmações e bloqueios.",
    icon: CalendarDays,
    group: "Operação",
    stageTag: "Etapa 7",
    collections: ["appointments", "availabilityRules", "blockedDates"],
  },
  {
    id: "admin-clientes",
    label: "Clientes",
    href: "/admin/clientes",
    description: "Cadastro completo de tutores, histórico e acesso individual.",
    icon: Users,
    group: "Operação",
    stageTag: "Etapa 3",
    collections: ["tutors", "profiles", "organizationMembers"],
  },
  {
    id: "admin-caes",
    label: "Cães & Prontuários",
    href: "/admin/caes",
    description: "Prontuário individual, saúde, gatilhos, objetivos e evolução.",
    icon: Dog,
    group: "Operação",
    stageTag: "Etapa 3",
    collections: ["dogs", "dogHealthRecords"],
  },
  {
    id: "admin-avaliacoes",
    label: "Avaliações Comportamentais",
    href: "/admin/avaliacoes",
    description: "Critérios 1–5, histórico imutável, anexos e comparativos.",
    icon: ClipboardCheck,
    group: "Acompanhamento",
    stageTag: "Etapa 4",
    collections: ["evaluations", "evaluationTemplates", "evaluationCriteria"],
  },
  {
    id: "admin-exercicios",
    label: "Biblioteca de Exercícios",
    href: "/admin/exercicios",
    description: "Categorias ilimitadas, orientações, imagens e vídeos demonstrativos.",
    icon: Dumbbell,
    group: "Acompanhamento",
    stageTag: "Etapa 5",
    collections: ["exercises", "exerciseCategories"],
  },
  {
    id: "admin-planos",
    label: "Planos de Treinamento",
    href: "/admin/planos",
    description: "Planos individuais por cão com progresso e metas reais.",
    icon: ClipboardList,
    group: "Acompanhamento",
    stageTag: "Etapa 5",
    collections: ["trainingPlans", "planExercises", "exerciseCompletions"],
  },
  {
    id: "admin-tarefas",
    label: "Tarefas",
    href: "/admin/tarefas",
    description: "Designação única ou recorrente, comprovações e aprovações.",
    icon: CheckSquare,
    group: "Acompanhamento",
    stageTag: "Etapa 6",
    collections: ["tasks", "taskAssignments", "taskSubmissions"],
  },
  {
    id: "admin-videos",
    label: "Vídeos para Análise",
    href: "/admin/videos",
    description: "Envios privados dos tutores, feedback e histórico de revisões.",
    icon: Video,
    group: "Acompanhamento",
    stageTag: "Etapa 9",
    collections: ["videoSubmissions"],
  },
  {
    id: "admin-servicos",
    label: "Serviços",
    href: "/admin/servicos",
    description: "Catálogo presencial/online, atribuições e solicitações.",
    icon: Sparkles,
    group: "Gestão",
    stageTag: "Etapa 6",
    collections: ["services", "serviceAssignments"],
  },
  {
    id: "admin-avaliacoes-adestrador",
    label: "Avaliação do Adestrador",
    href: "/admin/avaliacoes-adestrador",
    description: "Notas recebidas, distribuição, respostas e moderação.",
    icon: Award,
    group: "Gestão",
    stageTag: "Etapa 8",
    collections: ["trainerReviews", "reviewResponses", "reviewReports"],
  },
  {
    id: "admin-relatorios",
    label: "Relatórios",
    href: "/admin/relatorios",
    description: "Indicadores consolidados com filtros reais e exportação PDF.",
    icon: BarChart3,
    group: "Gestão",
    stageTag: "Etapa 10",
    collections: ["tutors", "dogs", "evaluations", "trainingPlans", "appointments", "trainerReviews"],
  },
  {
    id: "admin-configuracoes",
    label: "Configurações",
    href: "/admin/configuracoes",
    description: "Marca, horários, notificações, categorias, critérios e equipe.",
    icon: Settings,
    group: "Gestão",
    stageTag: "Etapa 10",
    collections: ["organizations", "availabilityRules", "notificationPreferences", "organizationMembers"],
  },
];

export const TUTOR_NAV_ITEMS: AppNavItem[] = [
  {
    id: "tutor-inicio",
    label: "Início",
    shortLabel: "Início",
    href: "/tutor",
    description: "Resumo do dia, próximos atendimentos e alertas.",
    icon: Home,
    stageTag: "Etapa 1 / 2",
    mobilePrimary: true,
  },
  {
    id: "tutor-caes",
    label: "Meus cães",
    shortLabel: "Cães",
    href: "/tutor/caes",
    description: "Perfis e prontuários dos cães vinculados à sua conta.",
    icon: PawPrint,
    stageTag: "Etapa 3",
    mobilePrimary: true,
    collections: ["dogs", "dogHealthRecords"],
  },
  {
    id: "tutor-tarefas",
    label: "Tarefas",
    shortLabel: "Tarefas",
    href: "/tutor/tarefas",
    description: "Atividades do dia, envio de fotos/vídeos e feedback.",
    icon: CheckSquare,
    stageTag: "Etapa 6",
    mobilePrimary: true,
    collections: ["taskAssignments", "taskSubmissions"],
  },
  {
    id: "tutor-agendamentos",
    label: "Agendamentos",
    shortLabel: "Agenda",
    href: "/tutor/agendamentos",
    description: "Solicitar atendimentos presenciais ou online e acompanhar status.",
    icon: CalendarDays,
    stageTag: "Etapa 7",
    mobilePrimary: true,
    collections: ["appointments", "availabilityRules", "blockedDates"],
  },
  {
    id: "tutor-exercicios",
    label: "Exercícios",
    href: "/tutor/exercicios",
    description: "Biblioteca orientada com demonstrações e recomendações.",
    icon: Dumbbell,
    stageTag: "Etapa 5",
    collections: ["exercises", "exerciseCategories"],
  },
  {
    id: "tutor-planos",
    label: "Planos",
    href: "/tutor/planos",
    description: "Planos individuais, progresso e execução de treinos.",
    icon: ClipboardList,
    stageTag: "Etapa 5",
    collections: ["trainingPlans", "planExercises", "exerciseCompletions"],
  },
  {
    id: "tutor-servicos",
    label: "Serviços",
    href: "/tutor/servicos",
    description: "Serviços disponíveis para solicitação de atendimento.",
    icon: Sparkles,
    stageTag: "Etapa 6",
    collections: ["services", "serviceAssignments"],
  },
  {
    id: "tutor-evolucao",
    label: "Evolução",
    href: "/tutor/evolucao",
    description: "Gráficos comportamentais e envios de vídeos para análise.",
    icon: Activity,
    stageTag: "Etapa 4 / 9",
    collections: ["evaluations", "videoSubmissions"],
  },
  {
    id: "tutor-avaliacoes",
    label: "Avaliações",
    href: "/tutor/avaliacoes",
    description: "Avaliar atendimentos concluídos e consultar feedbacks.",
    icon: MessageSquareHeart,
    stageTag: "Etapa 8",
    collections: ["trainerReviews", "reviewResponses"],
  },
  {
    id: "tutor-historico",
    label: "Histórico",
    href: "/tutor/historico",
    description: "Linha do tempo de atendimentos, tarefas e vídeos.",
    icon: History,
    stageTag: "Etapa 6 / 9",
    collections: ["appointments", "taskSubmissions", "videoSubmissions"],
  },
  {
    id: "tutor-perfil",
    label: "Perfil",
    href: "/tutor/perfil",
    description: "Dados cadastrais, senha, notificações e privacidade.",
    icon: UserCircle2,
    stageTag: "Etapa 2 / 9",
    collections: ["profiles", "tutors", "notificationPreferences"],
  },
];

export const ADMIN_NAV_GROUPS: NavGroup[] = ["Operação", "Acompanhamento", "Gestão"];

export function getNavItemByPath(items: AppNavItem[], pathname: string): AppNavItem | undefined {
  const exact = items.find((item) => item.href === pathname);
  if (exact) return exact;
  return items
    .filter((item) => item.href !== "/admin" && item.href !== "/tutor")
    .find((item) => pathname.startsWith(item.href));
}
