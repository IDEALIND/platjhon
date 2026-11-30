import type { Metadata } from "next";
import { AppointmentsView } from "@/modules/scheduling/components/appointments-view";

export const metadata: Metadata = { title: "Agenda" };

export default function AdminAgendaPage() {
  return <AppointmentsView mode="admin" />;
}
