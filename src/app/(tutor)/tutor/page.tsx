import type { Metadata } from "next";
import { TutorDashboardView } from "@/components/dashboard/tutor-dashboard-view";

export const metadata: Metadata = {
  title: "Área do Tutor",
};

export default function TutorDashboardPage() {
  return <TutorDashboardView />;
}
