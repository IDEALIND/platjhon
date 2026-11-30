import type { Metadata } from "next";
import { TutorsManagementView } from "@/modules/crm/components/tutors-management-view";

export const metadata: Metadata = {
  title: "Clientes",
};

export default function AdminClientesPage() {
  return <TutorsManagementView />;
}
