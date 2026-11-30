import type { Metadata } from "next";
import { ReviewsView } from "@/modules/reviews/components/reviews-view";

export const metadata: Metadata = { title: "Avaliações" };

export default function TutorAvaliacoesPage() {
  return <ReviewsView mode="tutor" />;
}
