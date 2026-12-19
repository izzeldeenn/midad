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
export const MAX_COMMENT_LENGTH = 1000;
export const MAX_REPORT_DETAILS_LENGTH = 500;

export const POST_FEED_PAGE_SIZE = 8;

export const REPORT_TARGET_TYPES = [
  "post",
  "comment",
  "artwork",
  "profile",
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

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
