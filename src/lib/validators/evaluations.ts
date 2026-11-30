import { z } from "zod";

export const evaluationCriterionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome do critério.")
    .max(120, "Máximo de 120 caracteres."),
  category: z.string().trim().max(80, "Máximo de 80 caracteres.").optional(),
  description: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
});

export type EvaluationCriterionFormValues = z.infer<typeof evaluationCriterionSchema>;

export const evaluationTemplateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome do modelo de avaliação.")
    .max(120, "Máximo de 120 caracteres."),
  description: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional(),
  criteriaIds: z
    .array(z.string().min(1))
    .min(1, "Selecione pelo menos 1 critério.")
    .max(20, "Máximo de 20 critérios por modelo."),
});

export type EvaluationTemplateFormValues = z.infer<typeof evaluationTemplateSchema>;

export const evaluationScoreSchema = z.object({
  criterionId: z.string().min(1),
  criterionName: z.string().min(1).max(120),
  score: z.number().int().min(1).max(5),
  notes: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
});

export const evaluationFormSchema = z.object({
  dogId: z.string().min(1, "Selecione o cão avaliado."),
  tutorId: z.string().min(1, "Tutor inválido."),
  templateId: z.string().optional(),
  templateName: z.string().optional(),
  evaluatedAtDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida."),
  scores: z
    .array(evaluationScoreSchema)
    .min(1, "Avalie pelo menos 1 critério.")
    .max(20, "Máximo de 20 critérios por avaliação."),
  summary: z.string().trim().max(3000, "Máximo de 3000 caracteres.").optional(),
  recommendations: z.string().trim().max(3000, "Máximo de 3000 caracteres.").optional(),
});

export type EvaluationFormValues = z.infer<typeof evaluationFormSchema>;

export const MAX_EVAL_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_EVAL_VIDEO_BYTES = 100 * 1024 * 1024;
export const ALLOWED_EVAL_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const ALLOWED_EVAL_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

export function validateEvaluationAttachmentFile(
  file: File
): { mediaType: "image" | "video" } | { error: string } {
  if (ALLOWED_EVAL_IMAGE_TYPES.includes(file.type)) {
    if (file.size > MAX_EVAL_IMAGE_BYTES) {
      return { error: `A imagem "${file.name}" excede o limite de 15 MB.` };
    }
    return { mediaType: "image" };
  }
  if (ALLOWED_EVAL_VIDEO_TYPES.includes(file.type)) {
    if (file.size > MAX_EVAL_VIDEO_BYTES) {
      return { error: `O vídeo "${file.name}" excede o limite de 100 MB.` };
    }
    return { mediaType: "video" };
  }
  return {
    error: `Formato não suportado em "${file.name}". Use JPEG/PNG/WebP ou MP4/MOV/WebM.`,
  };
}
