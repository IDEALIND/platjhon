import type { Metadata } from "next";
import { ServicesCatalogView } from "@/modules/services/components/services-catalog-view";

export const metadata: Metadata = { title: "Serviços" };

export default function TutorServicosPage() {
  return <ServicesCatalogView mode="tutor" />;
}
