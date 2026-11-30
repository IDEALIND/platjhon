import { z } from "zod";

export const ALLOWED_EXERCISE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];
export const ALLOWED_EXERCISE_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

export const MAX_EXERCISE_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_EXERCISE_VIDEO_BYTES = 100 * 1024 * 1024;

export function validateExerciseMediaFile(
  file: File,
  kind: "image" | "video"
): string | null {
  if (kind === "image") {
    if (!ALLOWED_EXERCISE_IMAGE_TYPES.includes(file.type)) {
      return "Imagem inválida. Utilize JPEG, PNG ou WebP.";
    }
    if (file.size > MAX_EXERCISE_IMAGE_BYTES) {
      return "A imagem excede o limite de 15 MB.";
    }
    return null;
  }

  if (!ALLOWED_EXERCISE_VIDEO_TYPES.includes(file.type)) {
    return "Vídeo inválido. Utilize MP4, MOV ou WebM.";
  }
  if (file.size > MAX_EXERCISE_VIDEO_BYTES) {
    return "O vídeo excede o limite de 100 MB.";
  }
  return null;
}

export const exerciseCategoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome da categoria.")
    .max(80, "Nome deve ter no máximo 80 caracteres."),
  description: z
    .string()
    .trim()
    .max(500, "Descrição deve ter no máximo 500 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type ExerciseCategoryFormValues = z.infer<typeof exerciseCategoryFormSchema>;

export const exerciseFormSchema = z.object({
  categoryId: z.string().trim().min(1, "Selecione uma categoria."),
  title: z
    .string()
    .trim()
    .min(2, "Informe o nome do exercício.")
    .max(160, "Nome deve ter no máximo 160 caracteres."),
  summary: z
    .string()
    .trim()
    .max(500, "Descrição e objetivo devem ter no máximo 500 caracteres.")
    .optional()
    .or(z.literal("")),
  instructions: z
    .string()
    .trim()
    .max(4000, "Orientações e cuidados devem ter no máximo 4.000 caracteres.")
    .optional()
    .or(z.literal("")),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  durationMinutes: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 240),
      "Informe duração inteira entre 1 e 240 minutos."
    )
    .optional()
    .or(z.literal("")),
  stepsText: z
    .string()
    .trim()
    .max(4500, "Passos excedem o tamanho permitido.")
    .optional()
    .or(z.literal("")),
  tagsText: z
    .string()
    .trim()
    .max(500, "Tags excedem o tamanho permitido.")
    .optional()
    .or(z.literal("")),
});

export type ExerciseFormValues = z.infer<typeof exerciseFormSchema>;

export const planExerciseInputSchema = z.object({
  exerciseId: z.string().trim().min(1, "Selecione um exercício."),
  title: z.string().trim().min(1).max(160),
  instructions: z
    .string()
    .trim()
    .max(2000, "Instruções do exercício devem ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
  targetReps: z
    .number()
    .int()
    .min(1, "Mínimo de 1 repetição.")
    .max(100, "Máximo de 100 repetições."),
  frequencyLabel: z
    .string()
    .trim()
    .max(80, "Frequência deve ter até 80 caracteres.")
    .optional()
    .or(z.literal("")),
});

export const trainingPlanFormSchema = z.object({
  tutorId: z.string().trim().min(1, "Selecione o tutor."),
  dogId: z.string().trim().min(1, "Selecione o cão."),
  title: z
    .string()
    .trim()
    .min(3, "Informe o título ou objetivo do plano.")
    .max(160, "Título deve ter no máximo 160 caracteres."),
  goalSummary: z
    .string()
    .trim()
    .max(1000, "Resumo do objetivo deve ter até 1.000 caracteres.")
    .optional()
    .or(z.literal("")),
  status: z.enum(["draft", "active", "paused", "completed", "archived"]),
  startDate: z.string().trim().optional().or(z.literal("")),
  targetEndDate: z.string().trim().optional().or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(2000, "Observações devem ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
  items: z
    .array(planExerciseInputSchema)
    .min(1, "Adicione pelo menos 1 exercício ao plano.")
    .max(50, "Limite de 50 exercícios por plano."),
});

export type TrainingPlanFormValues = z.infer<typeof trainingPlanFormSchema>;

export const exerciseCompletionSchema = z.object({
  notes: z
    .string()
    .trim()
    .max(1000, "Observação deve ter até 1.000 caracteres.")
    .optional()
    .or(z.literal("")),
  durationMinutes: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 240),
      "Informe duração entre 1 e 240 minutos."
    )
    .optional()
    .or(z.literal("")),
  rating: z
    .number()
    .int()
    .min(1)
    .max(5)
    .optional()
    .nullable(),
});

export type ExerciseCompletionFormValues = z.infer<typeof exerciseCompletionSchema>;
