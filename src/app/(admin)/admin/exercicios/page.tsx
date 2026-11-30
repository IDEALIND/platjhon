import type { Metadata } from "next";
import { ExercisesLibraryView } from "@/modules/exercises/components/exercises-library-view";

export const metadata: Metadata = { title: "Biblioteca de Exercícios" };

export default function AdminExerciciosPage() {
  return <ExercisesLibraryView mode="admin" />;
}
