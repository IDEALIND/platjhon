import type { Metadata } from "next";
import { DogsManagementView } from "@/modules/crm/components/dogs-management-view";

export const metadata: Metadata = {
  title: "Cães e Prontuários",
};

export default function AdminCaesPage() {
  return <DogsManagementView />;
}
