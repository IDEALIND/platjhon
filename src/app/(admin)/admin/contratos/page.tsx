import type { Metadata } from "next";
import { ContractsView } from "@/modules/contracts/components/contracts-view";

export const metadata: Metadata = { title: "Contratos" };

export default function AdminContratosPage() {
  return <ContractsView mode="admin" />;
}
