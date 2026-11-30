import type { Metadata } from "next";
import { EvaluationsAdminView } from "@/modules/evaluations/components/evaluations-admin-view";

export const metadata: Metadata = { title: "Avaliações Comportamentais" };

export default function AdminAvaliacoesPage() {
  return <EvaluationsAdminView />;
}
