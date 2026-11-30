import { z } from "zod";

export const trainerReviewFormSchema = z.object({
  appointmentId: z.string().trim().min(1, "Selecione o atendimento concluído."),
  overallRating: z.number().int().min(1).max(5),
  punctualityRating: z.number().int().min(1).max(5),
  clarityRating: z.number().int().min(1).max(5),
  careRating: z.number().int().min(1).max(5),
  wouldRecommend: z.boolean(),
  comment: z
    .string()
    .trim()
    .max(2000, "Comentário deve ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type TrainerReviewFormValues = z.infer<typeof trainerReviewFormSchema>;

export const reviewResponseSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Escreva uma resposta para o tutor.")
    .max(2000, "Resposta deve ter até 2.000 caracteres."),
});

export type ReviewResponseFormValues = z.infer<typeof reviewResponseSchema>;

export const reviewReportSchema = z.object({
  reason: z.enum([
    "spam",
    "offensive",
    "off_topic",
    "harassment",
    "inaccurate",
    "other",
  ]),
  details: z
    .string()
    .trim()
    .max(1500, "Detalhes devem ter até 1.500 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type ReviewReportFormValues = z.infer<typeof reviewReportSchema>;
