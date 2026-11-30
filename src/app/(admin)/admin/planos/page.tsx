import type { Metadata } from "next";
import { TrainingPlansView } from "@/modules/exercises/components/training-plans-view";

export const metadata: Metadata = { title: "Planos de Treinamento" };

export default function AdminPlanosPage() {
  return <TrainingPlansView mode="admin" />;
}
