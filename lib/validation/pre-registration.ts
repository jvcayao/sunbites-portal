import { z } from "zod";

export const contactSchema = z.object({
  full_name: z.string().min(1, "Full name is required").max(150),
  relationship: z.string().min(1, "Relationship is required").max(100),
  phone: z.string().min(1, "Phone number is required").max(30),
  address: z.string().min(1, "Address is required").max(255),
  email: z
    .union([z.string().email("Invalid email").max(150), z.literal("")])
    .optional(),
  is_primary: z.boolean().default(false),
});

export const preRegistrationSchema = z.object({
  branch_id: z
    .number({ error: "Please select a branch" })
    .min(1, "Please select a branch"),
  first_name: z.string().min(1, "First name is required").max(100),
  last_name: z.string().min(1, "Last name is required").max(100),
  student_number: z.union([z.string().max(50), z.literal("")]).optional(),
  grade_level: z.string().min(1, "Grade level is required"),
  section: z.union([z.string().max(100), z.literal("")]).optional(),
  birthday: z.string().min(1, "Birthday is required"),
  enrollment_type: z.enum(["subscription", "non_subscription"]),
  allergies: z.union([z.string().max(1000), z.literal("")]).optional(),
  notes: z.union([z.string().max(1000), z.literal("")]).optional(),
  signatory_name: z.string().min(1, "Signatory name is required").max(255),
  acknowledged_at: z.string(),
  contacts: z
    .array(contactSchema)
    .min(1, "At least one contact is required")
    .max(3),
});

export type PreRegistrationFormData = z.infer<typeof preRegistrationSchema>;
export type ContactFormData = z.infer<typeof contactSchema>;
