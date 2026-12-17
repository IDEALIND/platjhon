import type { Metadata } from "next";
import { ContractsView } from "@/modules/contracts/components/contracts-view";

export const metadata: Metadata = { title: "Meus Contratos" };

export default function TutorContratosPage() {
  return <ContractsView mode="tutor" />;
}
