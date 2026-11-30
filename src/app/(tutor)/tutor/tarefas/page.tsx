import type { Metadata } from "next";
import { TasksView } from "@/modules/tasks/components/tasks-view";

export const metadata: Metadata = { title: "Tarefas" };

export default function TutorTarefasPage() {
  return <TasksView mode="tutor" />;
}
