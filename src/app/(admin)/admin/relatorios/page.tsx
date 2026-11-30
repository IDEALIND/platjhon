import type { Metadata } from "next";
import { AdminReportsView } from "@/modules/org/components/admin-reports-view";

export const metadata: Metadata = { title: "Relatórios" };

export default function AdminRelatoriosPage() {
  return <AdminReportsView />;
}
