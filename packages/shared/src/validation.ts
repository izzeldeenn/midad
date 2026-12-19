import { z } from "zod";
import { locales, MEMBERSHIP_TYPES } from "./constants";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, {
    message: "username_format",
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email({ message: "email_invalid" })
  .max(254);

export const passwordSchema = z
  .string()
  .min(8, { message: "password_too_short" })
  .max(72, { message: "password_too_long" })
  .regex(/[A-Za-z]/, { message: "password_needs_letter" })
  .regex(/[0-9]/, { message: "password_needs_number" });

export const localeSchema = z.enum(locales);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: "password_required" }),
  locale: localeSchema,
});

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, { message: "display_name_short" })
    .max(80, { message: "display_name_long" }),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  membershipType: z.enum(MEMBERSHIP_TYPES),
  locale: localeSchema,
  acceptTerms: z.literal("on", {
    message: "terms_required",
  }),
});

export const onboardingSchema = z.object({
  membershipTypes: z
    .array(z.enum(MEMBERSHIP_TYPES))
    .min(1, { message: "membership_required" }),
  universityId: z.string().uuid().nullable().optional(),
  facultyId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  academicYear: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
});

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, { message: "display_name_short" })
    .max(80, { message: "display_name_long" }),
  username: usernameSchema,
  bio: z
    .string()
    .trim()
    .max(600, { message: "bio_long" })
    .optional()
    .transform((value) => value || null),
  universityId: z.string().uuid().nullable().optional(),
  facultyId: z.string().uuid().nullable().optional(),
  departmentId: z.string().uuid().nullable().optional(),
  academicYear: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  locale: localeSchema,
  isPublic: z.boolean().optional(),
  showUniversity: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
  locale: localeSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
    locale: localeSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwords_mismatch",
    path: ["confirmPassword"],
  });

export const verificationRequestSchema = z.object({
  universityId: z.string().uuid(),
  facultyId: z.string().uuid(),
  departmentId: z.string().uuid(),
  academicYear: z.string().trim().min(1).max(40),
  method: z.enum(["university_email", "student_card", "manual"]),
  note: z.string().trim().max(500).optional(),
});

export function normalizeUsernameHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  return cleaned.length >= 3 ? cleaned : `artist_${cleaned || "midad"}`.slice(0, 30);
}
