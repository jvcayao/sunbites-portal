import { z } from "zod";

export const profileSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export type ProfileFormData = z.infer<typeof profileSchema>;

export const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    password: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .regex(/[a-z]/, "New password must contain a lowercase letter")
      .regex(/[A-Z]/, "New password must contain an uppercase letter")
      .regex(/[0-9]/, "New password must contain a number")
      .regex(/[^a-zA-Z0-9]/, "New password must contain a symbol"),
    password_confirmation: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.password_confirmation, {
    error: "Passwords do not match",
    path: ["password_confirmation"],
  });

export type PasswordFormData = z.infer<typeof passwordSchema>;
