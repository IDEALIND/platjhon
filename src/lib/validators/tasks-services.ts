import { z } from "zod";

export const ALLOWED_TASK_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const ALLOWED_TASK_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

export const MAX_TASK_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_TASK_VIDEO_BYTES = 100 * 1024 * 1024;

export function validateTaskProofFile(
  file: File
): { mediaType: "image" | "video" } | { error: string } {
  if (ALLOWED_TASK_IMAGE_TYPES.includes(file.type)) {
    if (file.size > MAX_TASK_IMAGE_BYTES) {
      return { error: "A imagem excede o limite de 15 MB." };
    }
    return { mediaType: "image" };
  }

  if (ALLOWED_TASK_VIDEO_TYPES.includes(file.type)) {
    if (file.size > MAX_TASK_VIDEO_BYTES) {
      return { error: "O vídeo excede o limite de 100 MB." };
    }
    return { mediaType: "video" };
  }

  return {
    error: "Formato não permitido. Envie foto (JPEG, PNG, WebP) ou vídeo (MP4, MOV, WebM).",
  };
}

export const taskAssignmentFormSchema = z.object({
  tutorId: z.string().trim().min(1, "Selecione o tutor responsável."),
  dogIds: z
    .array(z.string().trim().min(1))
    .min(1, "Selecione pelo menos um cão para a tarefa."),
  taskId: z.string().trim().optional().or(z.literal("")),
  title: z
    .string()
    .trim()
    .min(3, "Informe o título da tarefa.")
    .max(160, "Título deve ter no máximo 160 caracteres."),
  category: z
    .string()
    .trim()
    .max(80, "Categoria deve ter até 80 caracteres.")
    .optional()
    .or(z.literal("")),
  instructions: z
    .string()
    .trim()
    .max(3000, "Instruções devem ter no máximo 3.000 caracteres.")
    .optional()
    .or(z.literal("")),
  recurrence: z.enum(["once", "daily", "weekly", "custom"]),
  requiresProof: z.boolean(),
  estimatedMinutes: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 240),
      "Informe duração entre 1 e 240 minutos."
    )
    .optional()
    .or(z.literal("")),
  dueDate: z
    .string()
    .trim()
    .min(10, "Informe a data limite (prazo)."),
  saveAsTemplate: z.boolean().optional(),
});

export type TaskAssignmentFormValues = z.infer<typeof taskAssignmentFormSchema>;

export const taskSubmissionFormSchema = z.object({
  notes: z
    .string()
    .trim()
    .max(2000, "Observação deve ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type TaskSubmissionFormValues = z.infer<typeof taskSubmissionFormSchema>;

export const taskReviewSchema = z.object({
  decision: z.enum(["approved", "needs_revision"]),
  reviewNotes: z
    .string()
    .trim()
    .max(2000, "Feedback deve ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type TaskReviewFormValues = z.infer<typeof taskReviewSchema>;

export const serviceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome do serviço.")
    .max(140, "Nome deve ter no máximo 140 caracteres."),
  description: z
    .string()
    .trim()
    .max(2000, "Descrição deve ter no máximo 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
  modality: z.enum(["in_person", "online", "hybrid"]),
  durationMinutes: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+$/.test(v) && Number(v) >= 15 && Number(v) <= 480,
      "Duração deve ser entre 15 e 480 minutos."
    ),
  referencePriceBrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d+([.,]\d{1,2})?$/.test(v),
      "Informe valor válido (ex.: 180,00) ou deixe em branco."
    )
    .optional()
    .or(z.literal("")),
  allowTutorRequest: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export const serviceAssignmentSchema = z.object({
  serviceId: z.string().trim().min(1, "Selecione um serviço."),
  tutorId: z.string().trim().min(1, "Selecione um tutor."),
  dogId: z.string().trim().optional().or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(1500, "Observações devem ter até 1.500 caracteres.")
    .optional()
    .or(z.literal("")),
  staffNotes: z
    .string()
    .trim()
    .max(1500, "Notas internas devem ter até 1.500 caracteres.")
    .optional()
    .or(z.literal("")),
  status: z.enum([
    "requested",
    "approved",
    "active",
    "completed",
    "rejected",
    "cancelled",
  ]),
});

export type ServiceAssignmentFormValues = z.infer<typeof serviceAssignmentSchema>;
