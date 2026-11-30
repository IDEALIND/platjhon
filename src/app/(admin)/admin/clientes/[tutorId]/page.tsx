import type { Metadata } from "next";
import { TutorDetailView } from "@/modules/crm/components/tutor-detail-view";

export const metadata: Metadata = {
  title: "Perfil do Tutor",
};

export default async function AdminTutorDetailPage({
  params,
}: {
  params: Promise<{ tutorId: string }>;
}) {
  const { tutorId } = await params;
  return <TutorDetailView tutorId={tutorId} />;
}
