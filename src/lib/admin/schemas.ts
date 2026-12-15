import { z } from "zod";

const STAFF_ROLE_VALUES = [
  "owner",
  "catalog_manager",
  "fulfillment",
  "support",
  "digital_marketing",
] as const;

export const staffProvisionSchema = z
  .object({
    identifier: z
      .string()
      .trim()
      .min(3, "Enter an existing user UUID or account email.")
      .max(160, "Identifier is too long.")
      .refine(
        (val) =>
          z.string().uuid().safeParse(val).success ||
          z.string().email().safeParse(val).success,
        "Enter a valid user UUID or email address for an existing account."
      ),
    role: z.enum(STAFF_ROLE_VALUES),
    active: z.boolean().default(true),
  })
  .strict();

export type StaffProvisionInput = z.infer<typeof staffProvisionSchema>;

export const auditQuerySchema = z.object({
  limit: z.preprocess((val) => {
    if (val === undefined || val === null || val === "") {
      return 25;
    }
    if (typeof val === "string" && !/^\d+$/.test(val.trim())) {
      return NaN;
    }
    return Number(val);
  }, z.number().int().min(1).max(50)),
});
