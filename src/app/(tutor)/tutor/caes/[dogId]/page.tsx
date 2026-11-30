import type { Metadata } from "next";
import { DogRecordView } from "@/modules/crm/components/dog-record-view";

export const metadata: Metadata = {
  title: "Prontuário do Cão",
};

export default async function TutorDogRecordPage({
  params,
}: {
  params: Promise<{ dogId: string }>;
}) {
  const { dogId } = await params;
  return <DogRecordView dogId={dogId} mode="tutor" />;
}
