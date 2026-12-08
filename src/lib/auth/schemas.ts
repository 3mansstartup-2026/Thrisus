import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(120, "Name must be 120 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  next: z.string().optional(),
});

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter your display name.")
    .max(120, "Display name must be 120 characters or fewer."),
  phone: z
    .string()
    .trim()
    .transform((val) => (val === "" ? null : val))
    .refine(
      (val) => val === null || /^\+?[0-9]{10,15}$/.test(val),
      "Enter a 10 to 15 digit phone number."
    ),
});
