import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Informe seu e-mail de acesso.")
    .email("Informe um endereço de e-mail válido."),
  password: z
    .string()
    .min(6, "A senha deve conter pelo menos 6 caracteres."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const recoverySchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Informe o e-mail cadastrado.")
    .email("Informe um endereço de e-mail válido."),
});

export type RecoveryFormValues = z.infer<typeof recoverySchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, "Informe sua senha atual (mínimo 6 caracteres)."),
    newPassword: z
      .string()
      .min(8, "A nova senha deve ter pelo menos 8 caracteres."),
    confirmPassword: z.string().min(1, "Confirme a nova senha."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "A confirmação não confere com a nova senha.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "A nova senha deve ser diferente da senha atual.",
    path: ["newPassword"],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const bootstrapOwnerSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, "Informe o nome do negócio.")
      .max(120, "Máximo de 120 caracteres."),
    ownerName: z
      .string()
      .trim()
      .min(2, "Informe o nome do proprietário.")
      .max(120, "Máximo de 120 caracteres."),
    email: z
      .string()
      .trim()
      .min(1, "Informe o e-mail administrativo.")
      .email("Informe um e-mail válido."),
    password: z
      .string()
      .min(8, "A senha inicial deve ter pelo menos 8 caracteres."),
    confirmPassword: z.string().min(1, "Confirme a senha."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export type BootstrapOwnerFormValues = z.infer<typeof bootstrapOwnerSchema>;
