import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/dashboard/admin-dashboard-view";

export const metadata: Metadata = {
  title: "Painel Administrativo",
};

export default function AdminDashboardPage() {
  return <AdminDashboardView />;
}
