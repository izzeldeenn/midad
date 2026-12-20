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
  MAX_POST_VIDEO_URL_LENGTH,
  MAX_COMMENT_LENGTH,
  MAX_REPORT_DETAILS_LENGTH,
  REPORT_TARGET_TYPES,
  REPORT_REASONS,
  CHALLENGE_STATUSES,
  CRITIQUE_FOCUSES,
  CRITIQUE_AXES,
  MAX_CHALLENGE_TITLE_LENGTH,
  MAX_CHALLENGE_DESCRIPTION_LENGTH,
  MAX_CHALLENGE_RULES_LENGTH,
  MAX_CHALLENGE_STATEMENT_LENGTH,
  MAX_CHALLENGE_VOTES_PER_USER,
  MAX_CRITIQUE_BODY_LENGTH,
  MAX_CRITIQUE_NOTE_LENGTH,
  MAX_EXHIBITION_TITLE_LENGTH,
  MAX_EXHIBITION_DESCRIPTION_LENGTH,
  MAX_EXHIBITION_CURATOR_NOTE_LENGTH,
  MAX_AMBASSADOR_BIO_LENGTH,
  LEARNING_STATUSES,
  COURSE_LEVELS,
  MAX_PATH_TITLE_LENGTH,
  MAX_PATH_DESCRIPTION_LENGTH,
  MAX_COURSE_TITLE_LENGTH,
  MAX_COURSE_DESCRIPTION_LENGTH,
  MAX_LESSON_TITLE_LENGTH,
  MAX_LESSON_CONTENT_LENGTH,
  MAX_LESSON_EXTERNAL_URL_LENGTH,
  MAX_RESOURCE_TITLE_LENGTH,
  MAX_RESOURCE_URL_LENGTH,
  PRODUCT_TYPES,
  PRODUCT_STATUSES,
  MAX_PRODUCT_TITLE_LENGTH,
  MAX_PRODUCT_DESCRIPTION_LENGTH,
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_INQUIRY_LENGTH,
  PROJECT_STATUSES,
  MAX_PROJECT_TITLE_LENGTH,
  MAX_PROJECT_DESCRIPTION_LENGTH,
  MAX_PROJECT_MESSAGE_LENGTH,
  MAX_PROJECT_SKILLS,
  MAX_PROJECT_SKILL_LENGTH,
  MAX_PROJECT_MEMBERS,
  EVENT_STATUSES,
  MAX_EVENT_TITLE_LENGTH,
  MAX_EVENT_DESCRIPTION_LENGTH,
  MAX_EVENT_LOCATION_LENGTH,
  GAME_KEYS,
  MAX_GAME_SCORE,
} from "./constants";
import { parseVideoUrl } from "./video";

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
  videoUrl: z
    .string()
    .trim()
    .max(MAX_POST_VIDEO_URL_LENGTH, { message: "post_video_invalid" })
    .optional()
    .transform((value) => value || null)
    .refine((value) => value === null || parseVideoUrl(value) !== null, {
      message: "post_video_invalid",
    })
    .transform((value) =>
      value ? (parseVideoUrl(value)?.canonicalUrl ?? null) : null,
    ),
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

function dateTimeSchema(message = "challenge_date_invalid") {
  return z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message,
    });
}

export const challengeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, { message: "challenge_title_short" })
      .max(MAX_CHALLENGE_TITLE_LENGTH, { message: "challenge_title_long" }),
    description: z
      .string()
      .trim()
      .min(1, { message: "challenge_description_required" })
      .max(MAX_CHALLENGE_DESCRIPTION_LENGTH, {
        message: "challenge_description_long",
      }),
    rules: z
      .string()
      .trim()
      .max(MAX_CHALLENGE_RULES_LENGTH, { message: "challenge_rules_long" })
      .nullable()
      .optional()
      .transform((value) => value || null),
    categoryId: z
      .string()
      .trim()
      .regex(UUID_PATTERN, { message: "post_category_invalid" })
      .nullable()
      .optional()
      .default(null),
    universityId: z.string().uuid({ message: "invalid_input" }).nullable().optional().default(null),
    startsAt: dateTimeSchema(),
    submissionsDeadlineAt: dateTimeSchema(),
    votingDeadlineAt: dateTimeSchema()
      .nullable()
      .optional()
      .transform((value) => value || null),
    maxVotesPerUser: z
      .number()
      .int({ message: "challenge_votes_invalid" })
      .min(1, { message: "challenge_votes_invalid" })
      .max(MAX_CHALLENGE_VOTES_PER_USER, { message: "challenge_votes_invalid" }),
  })
  .refine(
    (data) =>
      Date.parse(data.submissionsDeadlineAt) > Date.parse(data.startsAt),
    {
      message: "challenge_submissions_before_start",
      path: ["submissionsDeadlineAt"],
    },
  )
  .refine(
    (data) =>
      !data.votingDeadlineAt ||
      Date.parse(data.votingDeadlineAt) >
        Date.parse(data.submissionsDeadlineAt),
    {
      message: "challenge_voting_before_submissions",
      path: ["votingDeadlineAt"],
    },
  );

export const challengeIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "challenge_not_found" });

export const challengeSubmissionSchema = z.object({
  challengeId: challengeIdSchema,
  artworkId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "artwork_not_found" }),
  statement: z
    .string()
    .trim()
    .max(MAX_CHALLENGE_STATEMENT_LENGTH, {
      message: "challenge_statement_long",
    })
    .nullable()
    .optional()
    .transform((value) => value || null),
});

export const challengeStatusSchema = z.enum(
  CHALLENGE_STATUSES.filter((status) => status !== "draft") as [
    "open",
    "voting",
    "closed",
  ],
  { message: "challenge_invalid_transition" },
);

export const critiqueRequestSchema = z.object({
  artworkId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "artwork_not_found" }),
  focus: z.enum(CRITIQUE_FOCUSES, { message: "critique_focus_invalid" }),
  note: z
    .string()
    .trim()
    .max(MAX_CRITIQUE_NOTE_LENGTH, { message: "critique_note_long" })
    .nullable()
    .optional()
    .transform((value) => value || null),
});

export const critiqueSchema = z.object({
  requestId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "critique_request_not_found" }),
  axis: z.enum(CRITIQUE_AXES, { message: "critique_axis_invalid" }),
  body: z
    .string()
    .trim()
    .min(1, { message: "critique_required" })
    .max(MAX_CRITIQUE_BODY_LENGTH, { message: "critique_body_long" }),
});

export const critiqueIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "critique_not_found" });

export const exhibitionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, { message: "exhibition_title_short" })
      .max(MAX_EXHIBITION_TITLE_LENGTH, { message: "exhibition_title_long" }),
    description: z
      .string()
      .trim()
      .min(1, { message: "exhibition_description_required" })
      .max(MAX_EXHIBITION_DESCRIPTION_LENGTH, {
        message: "exhibition_description_long",
      }),
    curatorNote: z
      .string()
      .trim()
      .max(MAX_EXHIBITION_CURATOR_NOTE_LENGTH, {
        message: "exhibition_curator_note_long",
      })
      .nullable()
      .optional()
      .transform((value) => value || null),
    universityId: z
      .string()
      .uuid({ message: "invalid_input" })
      .nullable()
      .optional()
      .default(null),
    startsAt: dateTimeSchema("exhibition_date_invalid")
      .nullable()
      .optional()
      .transform((value) => value || null),
    endsAt: dateTimeSchema("exhibition_date_invalid")
      .nullable()
      .optional()
      .transform((value) => value || null),
  })
  .refine(
    (data) =>
      !data.startsAt ||
      !data.endsAt ||
      Date.parse(data.endsAt) > Date.parse(data.startsAt),
    {
      message: "exhibition_dates_invalid",
      path: ["endsAt"],
    },
  );

export const exhibitionIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "exhibition_not_found" });

export const exhibitionArtworkSchema = z.object({
  exhibitionId: exhibitionIdSchema,
  artworkId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "artwork_not_found" }),
});

export const exhibitionStatusSchema = z.enum(["published", "archived"], {
  message: "exhibition_invalid_transition",
});

export const ambassadorSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, { message: "ambassador_username_invalid" })
    .max(30, { message: "ambassador_username_invalid" })
    .regex(/^[a-zA-Z0-9_]+$/, { message: "ambassador_username_invalid" }),
  departmentId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "ambassador_department_not_found" }),
  bio: z
    .string()
    .trim()
    .max(MAX_AMBASSADOR_BIO_LENGTH, { message: "ambassador_bio_long" })
    .nullable()
    .optional()
    .transform((value) => value || null),
  termEnd: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(Date.parse(value))),
      { message: "ambassador_term_invalid" },
    )
    .nullable()
    .optional()
    .transform((value) => value || null),
});

export const ambassadorIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "ambassador_not_found" });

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


export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export const learningPathSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: "learning_title_short" })
    .max(MAX_PATH_TITLE_LENGTH, { message: "learning_title_long" }),
  description: z
    .string()
    .trim()
    .max(MAX_PATH_DESCRIPTION_LENGTH, { message: "path_description_long" })
    .optional()
    .default(""),
  status: z.enum(LEARNING_STATUSES, { message: "learning_status_invalid" }),
});

export const learningPathIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "learning_path_not_found" });

export const courseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: "learning_title_short" })
    .max(MAX_COURSE_TITLE_LENGTH, { message: "learning_title_long" }),
  description: z
    .string()
    .trim()
    .max(MAX_COURSE_DESCRIPTION_LENGTH, { message: "course_description_long" })
    .optional()
    .default(""),
  level: z.enum(COURSE_LEVELS, { message: "course_level_invalid" }),
  pathId: z
    .string()
    .trim()
    .regex(UUID_PATTERN, { message: "course_path_invalid" })
    .nullable()
    .optional()
    .transform((value) => value || null),
  status: z.enum(LEARNING_STATUSES, { message: "learning_status_invalid" }),
  sortOrder: z
    .number()
    .int({ message: "invalid_input" })
    .min(0, { message: "invalid_input" })
    .max(9999, { message: "invalid_input" })
    .optional()
    .default(0),
});

export const courseIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "course_not_found" });

export const lessonSchema = z
  .object({
    courseId: courseIdSchema,
    title: z
      .string()
      .trim()
      .min(2, { message: "learning_title_short" })
      .max(MAX_LESSON_TITLE_LENGTH, { message: "learning_title_long" }),
    content: z
      .string()
      .trim()
      .max(MAX_LESSON_CONTENT_LENGTH, { message: "lesson_content_long" })
      .optional()
      .default(""),
    externalUrl: z
      .string()
      .trim()
      .max(MAX_LESSON_EXTERNAL_URL_LENGTH, { message: "lesson_external_url_invalid" })
      .nullable()
      .optional()
      .transform((value) => value || null)
      .refine((value) => !value || isHttpUrl(value), {
        message: "lesson_external_url_invalid",
      }),
    durationMinutes: z
      .number()
      .int({ message: "lesson_duration_invalid" })
      .min(1, { message: "lesson_duration_invalid" })
      .max(600, { message: "lesson_duration_invalid" })
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    sortOrder: z
      .number()
      .int({ message: "invalid_input" })
      .min(0, { message: "invalid_input" })
      .max(9999, { message: "invalid_input" })
      .optional()
      .default(0),
  })
  .refine(
    (data) => data.content.length > 0 || data.externalUrl !== null,
    { message: "lesson_content_required", path: ["content"] },
  );

export const lessonIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "lesson_not_found" });

export const resourceSchema = z.object({
  lessonId: lessonIdSchema,
  title: z
    .string()
    .trim()
    .min(1, { message: "resource_title_required" })
    .max(MAX_RESOURCE_TITLE_LENGTH, { message: "resource_title_long" }),
  url: z
    .string()
    .trim()
    .max(MAX_RESOURCE_URL_LENGTH, { message: "resource_url_long" })
    .nullable()
    .optional()
    .transform((value) => value || null)
    .refine((value) => !value || isHttpUrl(value), {
      message: "resource_url_invalid",
    }),
});

export const resourceIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "resource_not_found" });

export const lessonRatingSchema = z.object({
  lessonId: lessonIdSchema,
  rating: z
    .number()
    .int({ message: "lesson_rating_invalid" })
    .min(1, { message: "lesson_rating_invalid" })
    .max(5, { message: "lesson_rating_invalid" }),
});

export const lessonActionSchema = z.object({
  lessonId: lessonIdSchema,
});

// Phase 6 validation ----------------------------------------------------------

const optionalDateSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))),
    { message: "project_deadline_invalid" },
  )
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const productSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: "product_title_short" })
    .max(MAX_PRODUCT_TITLE_LENGTH, { message: "product_title_long" }),
  description: z
    .string()
    .trim()
    .max(MAX_PRODUCT_DESCRIPTION_LENGTH, { message: "product_description_long" })
    .optional()
    .default(""),
  productType: z.enum(PRODUCT_TYPES, { message: "product_type_invalid" }),
  price: z
    .number({ message: "product_price_invalid" })
    .finite({ message: "product_price_invalid" })
    .min(0, { message: "product_price_invalid" })
    .max(MAX_PRODUCT_PRICE, { message: "product_price_invalid" }),
  status: z.enum(PRODUCT_STATUSES, { message: "product_status_invalid" }),
});

export const productIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "product_not_found" });

export const productInquirySchema = z.object({
  productId: productIdSchema,
  message: z
    .string()
    .trim()
    .min(1, { message: "product_inquiry_required" })
    .max(MAX_PRODUCT_INQUIRY_LENGTH, { message: "product_inquiry_long" }),
});

export const projectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { message: "project_title_short" })
    .max(MAX_PROJECT_TITLE_LENGTH, { message: "project_title_long" }),
  description: z
    .string()
    .trim()
    .max(MAX_PROJECT_DESCRIPTION_LENGTH, { message: "project_description_long" })
    .optional()
    .default(""),
  status: z.enum(PROJECT_STATUSES, { message: "project_status_invalid" }),
  maxMembers: z
    .number({ message: "project_members_invalid" })
    .int({ message: "project_members_invalid" })
    .min(1, { message: "project_members_invalid" })
    .max(MAX_PROJECT_MEMBERS, { message: "project_members_invalid" }),
  deadline: optionalDateSchema,
  skills: z
    .array(
      z
        .string()
        .trim()
        .min(1, { message: "project_skill_invalid" })
        .max(MAX_PROJECT_SKILL_LENGTH, { message: "project_skill_long" }),
    )
    .max(MAX_PROJECT_SKILLS, { message: "project_skills_max" })
    .optional()
    .default([]),
});

export const projectIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "project_not_found" });

export const projectApplicationSchema = z.object({
  projectId: projectIdSchema,
  message: z
    .string()
    .trim()
    .min(1, { message: "project_message_required" })
    .max(MAX_PROJECT_MESSAGE_LENGTH, { message: "project_message_long" }),
});

export const projectApplicationIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "project_application_not_found" });

export const projectApplicationReviewSchema = z.object({
  applicationId: projectApplicationIdSchema,
  decision: z.enum(["accept", "reject"], { message: "invalid_decision" }),
});

function eventDateSchema() {
  return z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "event_date_invalid",
    });
}

export const eventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, { message: "event_title_short" })
      .max(MAX_EVENT_TITLE_LENGTH, { message: "event_title_long" }),
    description: z
      .string()
      .trim()
      .min(1, { message: "event_description_required" })
      .max(MAX_EVENT_DESCRIPTION_LENGTH, { message: "event_description_long" }),
    location: z
      .string()
      .trim()
      .min(2, { message: "event_location_short" })
      .max(MAX_EVENT_LOCATION_LENGTH, { message: "event_location_long" }),
    startsAt: eventDateSchema(),
    endsAt: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((value) => value || null)
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
        message: "event_date_invalid",
      }),
    capacity: z
      .number({ message: "event_capacity_invalid" })
      .int({ message: "event_capacity_invalid" })
      .min(1, { message: "event_capacity_invalid" })
      .max(5000, { message: "event_capacity_invalid" })
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    universityId: z
      .string()
      .trim()
      .regex(UUID_PATTERN, { message: "event_university_invalid" })
      .nullable()
      .optional()
      .transform((value) => value || null),
    status: z.enum(EVENT_STATUSES, { message: "event_status_invalid" }),
  })
  .refine(
    (data) =>
      !data.endsAt ||
      new Date(data.endsAt).getTime() > new Date(data.startsAt).getTime(),
    { message: "event_dates_invalid", path: ["endsAt"] },
  );

export const eventIdSchema = z
  .string()
  .trim()
  .regex(UUID_PATTERN, { message: "event_not_found" });

export const gameScoreSchema = z.object({
  gameKey: z.enum(GAME_KEYS, { message: "game_invalid" }),
  score: z
    .number({ message: "game_score_invalid" })
    .int({ message: "game_score_invalid" })
    .min(0, { message: "game_score_invalid" })
    .max(MAX_GAME_SCORE, { message: "game_score_invalid" }),
});
