import { z } from "zod";
import {
  locales,
  MEMBERSHIP_TYPES,
  PRIVACY_LEVELS,
  MAX_ARTWORK_IMAGES,
  MAX_TAGS_PER_ARTWORK,
  MAX_TAG_LENGTH,
  MAX_SKILLS,
  MAX_SKILL_LENGTH,
  MAX_EXTERNAL_LINKS,
  MAX_LINK_LABEL_LENGTH,
  MAX_LINK_URL_LENGTH,
  MAX_POST_BODY_LENGTH,
  MAX_POST_IMAGES,
  MAX_COMMENT_LENGTH,
  MAX_REPORT_DETAILS_LENGTH,
  REPORT_TARGET_TYPES,
  REPORT_REASONS,
} from "./constants";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const uuidSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "invalid_input" });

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

export const externalLinkSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, { message: "link_label_required" })
    .max(MAX_LINK_LABEL_LENGTH, { message: "link_label_long" }),
  url: z
    .string()
    .trim()
    .min(1, { message: "link_url_required" })
    .max(MAX_LINK_URL_LENGTH, { message: "link_url_long" })
    .refine(
      (value) => {
        try {
          const url = new URL(value);
          return url.protocol === "http:" || url.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "link_url_invalid" },
    ),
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
  skills: z
    .array(
      z
        .string()
        .trim()
        .min(1, { message: "skill_invalid" })
        .max(MAX_SKILL_LENGTH, { message: "skill_too_long" }),
    )
    .max(MAX_SKILLS, { message: "skills_too_many" })
    .optional()
    .default([]),
  externalLinks: z
    .array(externalLinkSchema)
    .max(MAX_EXTERNAL_LINKS, { message: "links_too_many" })
    .optional()
    .default([]),
});

export const artworkSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: "artwork_title_short" })
    .max(140, { message: "artwork_title_long" }),
  description: z
    .string()
    .trim()
    .max(3000, { message: "artwork_description_long" })
    .optional()
    .transform((value) => value || null),
  categoryId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "artwork_category_invalid" }),
  year: z
    .number()
    .int({ message: "artwork_year_invalid" })
    .min(1000, { message: "artwork_year_invalid" })
    .max(2100, { message: "artwork_year_invalid" })
    .nullable()
    .optional()
    .default(null),
  materials: z
    .string()
    .trim()
    .max(160, { message: "artwork_materials_long" })
    .optional()
    .transform((value) => value || null),
  visibility: z.enum(PRIVACY_LEVELS),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, { message: "tag_invalid" })
        .max(MAX_TAG_LENGTH, { message: "tag_too_long" }),
    )
    .max(MAX_TAGS_PER_ARTWORK, { message: "tags_too_many" })
    .optional()
    .default([]),
});

export const artworkIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "artwork_not_found" });

export const artworkFilesCountSchema = z
  .number()
  .int()
  .max(MAX_ARTWORK_IMAGES, { message: "artwork_images_max" });

export const postSchema = z.object({
  body: z
    .string()
    .trim()
    .max(MAX_POST_BODY_LENGTH, { message: "post_body_long" })
    .optional()
    .default(""),
  categoryId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "post_category_invalid" })
    .nullable()
    .optional()
    .default(null),
  visibility: z.enum(PRIVACY_LEVELS),
  artworkId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "artwork_not_found" })
    .nullable()
    .optional()
    .default(null),
});

export const postIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "post_not_found" });

export const postFilesCountSchema = z
  .number()
  .int()
  .max(MAX_POST_IMAGES, { message: "post_images_max" });

export const commentSchema = z.object({
  postId: postIdSchema,
  body: z
    .string()
    .trim()
    .min(1, { message: "comment_required" })
    .max(MAX_COMMENT_LENGTH, { message: "comment_too_long" }),
});

export const commentIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "comment_not_found" });

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES, {
    message: "report_invalid_target",
  }),
  targetId: uuidSchema,
  reason: z.enum(REPORT_REASONS, { message: "report_invalid_reason" }),
  details: z
    .string()
    .trim()
    .max(MAX_REPORT_DETAILS_LENGTH, { message: "report_details_long" })
    .optional()
    .transform((value) => value || null),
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

export function parseCommaList(raw: string): string[] {
  return raw
    .split(/[,،\n]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function normalizeTagList(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const tag = value.trim().replace(/\s+/g, " ").toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  return result;
}
