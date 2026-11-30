import type { Metadata } from "next";
import { TutorDogsView } from "@/modules/crm/components/tutor-dogs-view";

export const metadata: Metadata = {
  title: "Meus cães",
};

export default function TutorCaesPage() {
  return <TutorDogsView />;
}
