import type { Metadata } from "next";
import { ExercisesLibraryView } from "@/modules/exercises/components/exercises-library-view";

export const metadata: Metadata = { title: "Exercícios" };

export default function TutorExerciciosPage() {
  return <ExercisesLibraryView mode="tutor" />;
}
