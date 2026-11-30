import { z } from "zod";

const hexColorRegex = /^#([0-9a-fA-F]{6})$/;

export const organizationSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome da organização (mín. 2 caracteres).")
    .max(120, "Nome muito longo."),
  tradeName: z.string().trim().max(160).optional().or(z.literal("")),
  tagline: z.string().trim().max(160).optional().or(z.literal("")),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Informe um e-mail institucional válido.")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  whatsapp: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(40).optional().or(z.literal("")),
  zipCode: z.string().trim().max(20).optional().or(z.literal("")),
  timezone: z.string().trim().min(2).max(64),
  primaryColor: z
    .string()
    .trim()
    .regex(hexColorRegex, "Use código hexadecimal #RRGGBB.")
    .optional()
    .or(z.literal("")),
  secondaryColor: z
    .string()
    .trim()
    .regex(hexColorRegex, "Use código hexadecimal #RRGGBB.")
    .optional()
    .or(z.literal("")),
  slotDurationMinutes: z.number().int().min(15).max(480),
  bufferMinutes: z.number().int().min(0).max(120),
  maxAdvanceDays: z.number().int().min(1).max(365),
  minNoticeHours: z.number().int().min(0).max(168),
  allowTutorRequest: z.boolean(),
  autoConfirm: z.boolean(),
  emailReminders: z.boolean(),
  pushReminders: z.boolean(),
  reminderHoursBefore: z.number().int().min(1).max(168),
});

export type OrganizationSettingsFormValues = z.infer<
  typeof organizationSettingsSchema
>;

export const inviteTrainerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Informe o nome completo do adestrador.")
    .max(120),
  email: z.string().trim().email("Informe um e-mail válido."),
  temporaryPassword: z
    .string()
    .min(8, "A senha provisória precisa ter ao menos 8 caracteres.")
    .max(64),
});

export type InviteTrainerFormValues = z.infer<typeof inviteTrainerSchema>;

export function validateBrandLogoFile(file: File): string | null {
  const allowed = ["image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) {
    return "A logomarca deve ser PNG, JPG ou WEBP.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "A logomarca deve ter no máximo 5 MB.";
  }
  return null;
}
