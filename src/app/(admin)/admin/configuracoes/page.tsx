import type { Metadata } from "next";
import { OrgSettingsView } from "@/modules/org/components/org-settings-view";

export const metadata: Metadata = { title: "Configurações" };

export default function AdminConfiguracoesPage() {
  return <OrgSettingsView />;
}
