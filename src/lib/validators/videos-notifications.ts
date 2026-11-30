import { z } from "zod";

export const ALLOWED_SUBMISSION_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

export const MAX_SUBMISSION_VIDEO_BYTES = 100 * 1024 * 1024;

export function validateVideoSubmissionFile(file: File): string | null {
  if (
    !ALLOWED_SUBMISSION_VIDEO_TYPES.includes(
      file.type as (typeof ALLOWED_SUBMISSION_VIDEO_TYPES)[number]
    )
  ) {
    return "Formato inválido. Utilize MP4, MOV ou WebM.";
  }
  if (file.size <= 0) {
    return "O arquivo de vídeo está vazio.";
  }
  if (file.size > MAX_SUBMISSION_VIDEO_BYTES) {
    return "O vídeo excede o limite de 100 MB.";
  }
  return null;
}

export const videoSubmissionFormSchema = z.object({
  tutorId: z.string().trim().min(1, "Tutor obrigatório."),
  dogId: z.string().trim().min(1, "Selecione o cão."),
  exerciseId: z.string().trim().optional().or(z.literal("")),
  title: z
    .string()
    .trim()
    .min(3, "Informe um título para o vídeo.")
    .max(160, "Título deve ter até 160 caracteres."),
  tutorNotes: z
    .string()
    .trim()
    .max(2000, "Observações devem ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type VideoSubmissionFormValues = z.infer<
  typeof videoSubmissionFormSchema
>;

export const videoReviewFormSchema = z.object({
  status: z.enum(["in_review", "reviewed", "archived"]),
  trainerFeedback: z
    .string()
    .trim()
    .max(3000, "Feedback deve ter até 3.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type VideoReviewFormValues = z.infer<typeof videoReviewFormSchema>;
