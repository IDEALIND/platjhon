import type { Metadata } from "next";
import { AppointmentsView } from "@/modules/scheduling/components/appointments-view";

export const metadata: Metadata = { title: "Agendamentos" };

export default function TutorAgendamentosPage() {
  return <AppointmentsView mode="tutor" />;
}
