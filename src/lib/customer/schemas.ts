import { z } from "zod";

export const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
export const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

export const addressIdSchema = z
  .string()
  .trim()
  .uuid("Invalid address identifier.");

export const addressInputSchema = z.object({
  recipientName: z
    .string()
    .trim()
    .min(1, "Enter the recipient's full name.")
    .max(120, "Recipient name must be 120 characters or fewer."),
  phone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, "Enter a valid 10 to 15 digit mobile number."),
  line1: z
    .string()
    .trim()
    .min(1, "Enter house/flat number and street address.")
    .max(200, "Address line 1 must be 200 characters or fewer."),
  line2: z
    .string()
    .trim()
    .max(200, "Address line 2 must be 200 characters or fewer.")
    .transform((val) => (val === "" ? null : val))
    .optional()
    .default(null),
  city: z
    .string()
    .trim()
    .min(1, "Enter city or town.")
    .max(100, "City must be 100 characters or fewer."),
  state: z
    .string()
    .trim()
    .min(1, "Enter state or union territory.")
    .max(100, "State must be 100 characters or fewer."),
  postalCode: z
    .string()
    .trim()
    .regex(INDIAN_PIN_REGEX, "Enter a valid 6-digit Indian PIN code."),
  isDefault: z.boolean().optional().default(false),
});

export type AddressInput = z.infer<typeof addressInputSchema>;

export const wishlistProductSchema = z.object({
  productId: z.string().trim().uuid("Invalid product identifier."),
});

export type WishlistProductInput = z.infer<typeof wishlistProductSchema>;
