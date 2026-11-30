import { z } from "zod";

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateStrRegex = /^\d{4}-\d{2}-\d{2}$/;

export const availabilityRuleSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(hhmmRegex, "Horário inicial inválido (HH:MM)."),
    endTime: z.string().regex(hhmmRegex, "Horário final inválido (HH:MM)."),
    slotDurationMinutes: z
      .number()
      .int()
      .min(15, "Duração mínima de 15 minutos.")
      .max(480, "Duração máxima de 480 minutos."),
    bufferMinutes: z
      .number()
      .int()
      .min(0, "Intervalo mínimo de 0 min.")
      .max(120, "Intervalo máximo de 120 min."),
    modalities: z
      .array(z.enum(["in_person", "online"]))
      .min(1, "Selecione ao menos uma modalidade.")
      .max(2),
    validFrom: z
      .string()
      .regex(dateStrRegex, "Data inicial inválida.")
      .optional()
      .or(z.literal(""))
      .nullable(),
    validUntil: z
      .string()
      .regex(dateStrRegex, "Data final inválida.")
      .optional()
      .or(z.literal(""))
      .nullable(),
  })
  .refine((val) => val.endTime > val.startTime, {
    message: "O horário final deve ser posterior ao horário inicial.",
    path: ["endTime"],
  })
  .refine(
    (val) => {
      if (!val.validFrom || !val.validUntil) return true;
      return val.validUntil >= val.validFrom;
    },
    {
      message: "A data final do período deve ser igual ou posterior à data inicial.",
      path: ["validUntil"],
    }
  );

export type AvailabilityRuleFormValues = z.infer<typeof availabilityRuleSchema>;

export const blockedDateSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida."),
    allDay: z.boolean(),
    startTime: z.string().optional().or(z.literal("")),
    endTime: z.string().optional().or(z.literal("")),
    reason: z
      .string()
      .trim()
      .max(300, "Motivo deve ter até 300 caracteres.")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (val) => {
      if (val.allDay) return true;
      return (
        hhmmRegex.test(val.startTime ?? "") &&
        hhmmRegex.test(val.endTime ?? "") &&
        (val.endTime ?? "") > (val.startTime ?? "")
      );
    },
    {
      message: "Para bloqueio parcial, informe início e término válidos (HH:MM).",
      path: ["endTime"],
    }
  );

export type BlockedDateFormValues = z.infer<typeof blockedDateSchema>;

export const appointmentRequestSchema = z.object({
  tutorId: z.string().trim().min(1, "Selecione o tutor."),
  dogId: z.string().trim().min(1, "Selecione o cão."),
  serviceId: z.string().trim().optional().or(z.literal("")),
  modality: z.enum(["in_person", "online"]),
  dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Selecione a data."),
  startTime: z.string().regex(hhmmRegex, "Selecione um horário válido."),
  endTime: z.string().regex(hhmmRegex, "Horário final inválido."),
  locationNotes: z
    .string()
    .trim()
    .max(500, "Local deve ter até 500 caracteres.")
    .optional()
    .or(z.literal("")),
  meetingUrl: z
    .string()
    .trim()
    .max(1000, "Link deve ter até 1.000 caracteres.")
    .refine(
      (v) => v === "" || /^https?:\/\/.+/.test(v),
      "Informe uma URL válida (https://...)."
    )
    .optional()
    .or(z.literal("")),
  tutorNotes: z
    .string()
    .trim()
    .max(1000, "Observações devem ter até 1.000 caracteres.")
    .optional()
    .or(z.literal("")),
  staffNotes: z
    .string()
    .trim()
    .max(2000, "Notas internas devem ter até 2.000 caracteres.")
    .optional()
    .or(z.literal("")),
});

export type AppointmentRequestFormValues = z.infer<
  typeof appointmentRequestSchema
>;
