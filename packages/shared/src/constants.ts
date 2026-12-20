export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const MEMBERSHIP_TYPES = [
  "student",
  "graduate",
  "artist",
  "educator",
  "organization",
] as const;
export type MembershipType = (typeof MEMBERSHIP_TYPES)[number];

export const USER_ROLES = [
  "member",
  "verified_student",
  "graduate",
  "artist",
  "educator",
  "university_moderator",
  "global_moderator",
  "administrator",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_ROLES = [
  "administrator",
  "global_moderator",
] as const;

export const MODERATOR_ROLES = [
  "administrator",
  "global_moderator",
  "university_moderator",
] as const;

export const ARTWORK_TYPES = [
  "painting",
  "drawing",
  "graphic_design",
  "interior_design",
  "sculpture",
  "photography",
  "3d_art",
  "animation",
  "crafts",
  "other",
] as const;
export type ArtworkType = (typeof ARTWORK_TYPES)[number];

export const VERIFICATION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PRIVACY_LEVELS = ["public", "unlisted", "private"] as const;
export type PrivacyLevel = (typeof PRIVACY_LEVELS)[number];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_ARTWORK_IMAGES = 6;
export const MAX_TAGS_PER_ARTWORK = 10;
export const MAX_TAG_LENGTH = 24;
export const MAX_SKILLS = 20;
export const MAX_SKILL_LENGTH = 40;
export const MAX_EXTERNAL_LINKS = 6;
export const MAX_LINK_LABEL_LENGTH = 60;
export const MAX_LINK_URL_LENGTH = 300;

export const MAX_POST_IMAGES = 4;
export const MAX_POST_BODY_LENGTH = 2000;
export const MAX_POST_VIDEO_URL_LENGTH = 500;
export const MAX_COMMENT_LENGTH = 1000;
export const MAX_REPORT_DETAILS_LENGTH = 500;

export const POST_FEED_PAGE_SIZE = 8;

export const REPORT_TARGET_TYPES = [
  "post",
  "comment",
  "artwork",
  "profile",
  "challenge",
  "challenge_submission",
  "critique",
  "product",
] as const;

export const CHALLENGE_STATUSES = [
  "draft",
  "open",
  "voting",
  "closed",
] as const;
export type ChallengeStatus = (typeof CHALLENGE_STATUSES)[number];

export const MAX_CHALLENGE_TITLE_LENGTH = 140;
export const MAX_CHALLENGE_DESCRIPTION_LENGTH = 5000;
export const MAX_CHALLENGE_RULES_LENGTH = 3000;
export const MAX_CHALLENGE_STATEMENT_LENGTH = 1000;
export const MAX_CHALLENGE_VOTES_PER_USER = 10;
export const CHALLENGES_PAGE_SIZE = 24;

export const CRITIQUE_FOCUSES = [
  "overall",
  "composition",
  "color",
  "technique",
  "idea",
] as const;
export type CritiqueFocus = (typeof CRITIQUE_FOCUSES)[number];

export const CRITIQUE_AXES = [
  "general",
  "composition",
  "color",
  "technique",
  "idea",
] as const;
export type CritiqueAxis = (typeof CRITIQUE_AXES)[number];

export const MAX_CRITIQUE_BODY_LENGTH = 1500;
export const MAX_CRITIQUE_NOTE_LENGTH = 500;

export const EXHIBITION_STATUSES = [
  "draft",
  "published",
  "archived",
] as const;
export type ExhibitionStatus = (typeof EXHIBITION_STATUSES)[number];

export const MAX_EXHIBITION_TITLE_LENGTH = 140;
export const MAX_EXHIBITION_DESCRIPTION_LENGTH = 5000;
export const MAX_EXHIBITION_CURATOR_NOTE_LENGTH = 3000;
export const EXHIBITIONS_PAGE_SIZE = 24;

export const MAX_AMBASSADOR_BIO_LENGTH = 500;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const LEARNING_STATUSES = ["draft", "published", "archived"] as const;
export type LearningStatus = (typeof LEARNING_STATUSES)[number];

export const COURSE_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const MAX_PATH_TITLE_LENGTH = 160;
export const MAX_PATH_DESCRIPTION_LENGTH = 3000;
export const MAX_COURSE_TITLE_LENGTH = 160;
export const MAX_COURSE_DESCRIPTION_LENGTH = 5000;
export const MAX_LESSON_TITLE_LENGTH = 160;
export const MAX_LESSON_CONTENT_LENGTH = 20000;
export const MAX_LESSON_EXTERNAL_URL_LENGTH = 500;
export const MAX_RESOURCE_TITLE_LENGTH = 160;
export const MAX_RESOURCE_URL_LENGTH = 500;
export const MAX_LEARNING_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_LEARNING_FILE_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;
export const LEARNING_PAGE_SIZE = 24;

export const PRODUCT_TYPES = [
  "artwork",
  "print",
  "craft",
  "service",
  "material",
  "other",
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_STATUSES = [
  "draft",
  "published",
  "sold_out",
  "archived",
] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const MAX_PRODUCT_TITLE_LENGTH = 160;
export const MAX_PRODUCT_DESCRIPTION_LENGTH = 5000;
export const MAX_PRODUCT_IMAGES = 6;
export const MAX_PRODUCT_PRICE = 9999999999.99;
export const MAX_PRODUCT_INQUIRY_LENGTH = 1000;
export const MARKETPLACE_PAGE_SIZE = 24;

export const PROJECT_STATUSES = [
  "draft",
  "open",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MAX_PROJECT_TITLE_LENGTH = 160;
export const MAX_PROJECT_DESCRIPTION_LENGTH = 5000;
export const MAX_PROJECT_MESSAGE_LENGTH = 1000;
export const MAX_PROJECT_SKILLS = 12;
export const MAX_PROJECT_SKILL_LENGTH = 40;
export const MAX_PROJECT_MEMBERS = 50;
export const PROJECTS_PAGE_SIZE = 24;

export const EVENT_STATUSES = [
  "draft",
  "published",
  "cancelled",
  "archived",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const MAX_EVENT_TITLE_LENGTH = 160;
export const MAX_EVENT_DESCRIPTION_LENGTH = 8000;
export const MAX_EVENT_LOCATION_LENGTH = 200;
export const MAX_EVENT_IMAGES = 6;
export const EVENTS_PAGE_SIZE = 24;

export const GAME_KEYS = [
  "color_master",
  "composition_challenge",
  "shape_puzzle",
  "art_quiz",
] as const;
export type GameKey = (typeof GAME_KEYS)[number];
export const MAX_GAME_SCORE = 1000;
export const GAME_MASTER_SCORE = 800;
export const GAME_LEADERBOARD_LIMIT = 10;

export const REPORT_REASONS = [
  "spam",
  "harassment",
  "copyright",
  "inappropriate",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = [
  "open",
  "reviewed",
  "resolved",
  "dismissed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_MODERATION_ACTIONS = [
  "dismiss",
  "resolve",
  "remove_content",
] as const;
export type ReportModerationAction = (typeof REPORT_MODERATION_ACTIONS)[number];

export interface ExternalLink {
  label: string;
  url: string;
}
