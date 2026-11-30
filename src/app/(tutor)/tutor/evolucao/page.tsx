import type { Metadata } from "next";
import { TutorEvolutionView } from "@/modules/evaluations/components/tutor-evolution-view";

export const metadata: Metadata = { title: "Evolução e Vídeos" };

export default function TutorEvolucaoPage() {
  return <TutorEvolutionView />;
}
