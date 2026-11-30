import type { Metadata } from "next";
import { VideosAdminView } from "@/modules/videos/components/videos-admin-view";

export const metadata: Metadata = { title: "Vídeos para Análise" };

export default function AdminVideosPage() {
  return <VideosAdminView />;
}
