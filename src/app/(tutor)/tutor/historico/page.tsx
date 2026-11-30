import type { Metadata } from "next";
import { TutorHistoryView } from "@/modules/crm/components/tutor-history-view";

export const metadata: Metadata = { title: "Histórico" };

export default function TutorHistoricoPage() {
  return <TutorHistoryView />;
}
