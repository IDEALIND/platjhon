import { z } from "zod";
import { isValidCpfDigits } from "@/lib/utils/formatters";

export const tutorFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome completo do tutor.")
    .max(120, "Máximo de 120 caracteres."),
  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Informe um e-mail válido."
    ),
  phone: z.string().trim().max(30, "Telefone muito longo.").optional(),
  whatsapp: z.string().trim().max(30, "WhatsApp muito longo.").optional(),
  documentNumber: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || isValidCpfDigits(val), "CPF inválido."),
  address: z.string().trim().max(250, "Máximo de 250 caracteres.").optional(),
  city: z.string().trim().max(80, "Máximo de 80 caracteres.").optional(),
  state: z.string().trim().max(40, "Máximo de 40 caracteres.").optional(),
  zipCode: z.string().trim().max(20, "Máximo de 20 caracteres.").optional(),
  emergencyContact: z.string().trim().max(160, "Máximo de 160 caracteres.").optional(),
  notes: z.string().trim().max(2000, "Máximo de 2000 caracteres.").optional(),
  status: z.enum(["active", "inactive", "invited", "archived"]),
});

export type TutorFormValues = z.infer<typeof tutorFormSchema>;

export const tutorAccessSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "E-mail é obrigatório para criar acesso individual.")
    .email("Informe um e-mail válido."),
  displayName: z
    .string()
    .trim()
    .min(2, "Informe o nome de exibição.")
    .max(120, "Máximo de 120 caracteres."),
  temporaryPassword: z
    .string()
    .min(8, "A senha provisória deve ter no mínimo 8 caracteres.")
    .max(72, "Máximo de 72 caracteres."),
});

export type TutorAccessFormValues = z.infer<typeof tutorAccessSchema>;

export const tutorSelfContactSchema = z.object({
  phone: z.string().trim().max(30, "Máximo de 30 caracteres.").optional(),
  whatsapp: z.string().trim().max(30, "Máximo de 30 caracteres.").optional(),
  address: z.string().trim().max(250, "Máximo de 250 caracteres.").optional(),
});

export type TutorSelfContactValues = z.infer<typeof tutorSelfContactSchema>;

export const dogFormSchema = z.object({
  tutorId: z.string().trim().min(1, "Selecione o tutor responsável."),
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do cão.")
    .max(100, "Máximo de 100 caracteres."),
  breed: z.string().trim().max(100, "Máximo de 100 caracteres.").optional(),
  sex: z.enum(["male", "female", "unknown"]),
  size: z.enum(["small", "medium", "large", "giant"]),
  birthDate: z.string().trim().optional(),
  ageYears: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const parsed = Number(val.replace(",", "."));
        return Number.isFinite(parsed) && parsed >= 0 && parsed <= 30;
      },
      "Informe a idade em anos entre 0 e 30 (ex.: 2 ou 1,5)."
    ),
  weightKg: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const parsed = Number(val.replace(",", "."));
        return Number.isFinite(parsed) && parsed >= 0.1 && parsed <= 150;
      },
      "Informe peso válido entre 0,1 kg e 150 kg."
    ),
  neutered: z.boolean(),
  temperament: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
  behaviorHistory: z.string().trim().max(2000, "Máximo de 2000 caracteres.").optional(),
  fearsText: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional(),
  triggersText: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional(),
  difficultiesText: z.string().trim().max(1200, "Máximo de 1200 caracteres.").optional(),
  behaviorGoalsText: z.string().trim().max(1200, "Máximo de 1200 caracteres.").optional(),
  allergies: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
  medications: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
  medicalNotes: z.string().trim().max(2000, "Máximo de 2000 caracteres.").optional(),
  observations: z.string().trim().max(2000, "Máximo de 2000 caracteres.").optional(),
  status: z.enum(["active", "paused", "completed", "archived"]),
});

export type DogFormValues = z.infer<typeof dogFormSchema>;

export const dogHealthRecordSchema = z.object({
  recordType: z.enum([
    "vaccine",
    "deworming",
    "allergy",
    "medication",
    "vet_note",
    "incident",
    "other",
  ]),
  title: z
    .string()
    .trim()
    .min(2, "Informe o título do registro.")
    .max(160, "Máximo de 160 caracteres."),
  description: z.string().trim().max(2000, "Máximo de 2000 caracteres.").optional(),
  veterinarian: z.string().trim().max(120, "Máximo de 120 caracteres.").optional(),
  clinicName: z.string().trim().max(120, "Máximo de 120 caracteres.").optional(),
  administeredAt: z.string().trim().optional(),
  nextDueAt: z.string().trim().optional(),
});

export type DogHealthRecordFormValues = z.infer<typeof dogHealthRecordSchema>;

export const MAX_DOG_PHOTO_BYTES = 10 * 1024 * 1024;
export const ALLOWED_DOG_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
