import { z } from "zod";

export const CATEGORIES = [
  { value: "FoodQuality", label: "Food Quality" },
  { value: "Service", label: "Service" },
  { value: "PortionSize", label: "Portion Size" },
  { value: "Cleanliness", label: "Cleanliness" },
  { value: "General", label: "General" },
] as const;

export type CategoryValue = (typeof CATEGORIES)[number]["value"];

const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as [
  CategoryValue,
  ...CategoryValue[],
];

export const feedbackSchema = z.object({
  student_id: z.number().optional(),
  category: z.enum(CATEGORY_VALUES, { error: "Please select a category" }),
  rating: z.number({ error: "Please select a rating" }).min(1).max(5),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export type FeedbackFormData = z.infer<typeof feedbackSchema>;
