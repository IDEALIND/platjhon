import type { Metadata } from "next";
import { ReviewsView } from "@/modules/reviews/components/reviews-view";

export const metadata: Metadata = { title: "Avaliação do Adestrador" };

export default function AdminAvaliacoesAdestradorPage() {
  return <ReviewsView mode="admin" />;
}
