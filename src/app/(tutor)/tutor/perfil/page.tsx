import type { Metadata } from "next";
import { TutorProfileView } from "@/modules/crm/components/tutor-profile-view";

export const metadata: Metadata = { title: "Meu Perfil" };

export default function TutorPerfilPage() {
  return <TutorProfileView />;
}
