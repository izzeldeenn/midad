import type { Dictionary } from "@/lib/i18n/types";

interface ErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  status?: number | null;
  name?: string | null;
}

function getRawErrorKey(error: unknown): string | null {
  if (!error) return null;
  if (typeof error === "string") return error;
  const value = error as ErrorLike;
  const code = value.code ?? "";
  const message = value.message ?? "";

  const knownKeys = new Set([
    "username_format",
    "username_taken",
    "email_invalid",
    "password_required",
    "password_too_short",
    "password_too_long",
    "password_needs_letter",
    "password_needs_number",
    "display_name_short",
    "display_name_long",
    "terms_required",
    "membership_required",
    "bio_long",
    "passwords_mismatch",
    "invalid_credentials",
    "email_not_confirmed",
    "email_exists",
    "weak_password",
    "rate_limited",
    "invalid_input",
    "unexpected",
    "supabase_not_configured",
    "not_authenticated",
    "not_authorized",
    "profile_not_found",
    "request_not_found",
    "request_pending",
    "request_already_reviewed",
    "invalid_decision",
    "service_role_missing",
    "delete_failed",
    "invalid_affiliation",
    "invalid_department",
    "invalid_faculty",
    "verification_failed",
    "unknown",
    "artwork_title_short",
    "artwork_title_long",
    "artwork_description_long",
    "artwork_materials_long",
    "artwork_year_invalid",
    "artwork_category_invalid",
    "artwork_images_max",
    "artwork_media_required",
    "artwork_not_found",
    "artwork_save_failed",
    "artwork_upload_failed",
    "artwork_delete_failed",
    "image_required",
    "image_invalid_type",
    "image_too_large",
    "image_invalid_content",
    "tag_invalid",
    "tag_too_long",
    "tags_too_many",
    "skill_invalid",
    "skill_too_long",
    "skills_too_many",
    "link_label_required",
    "link_label_long",
    "link_url_required",
    "link_url_long",
    "link_url_invalid",
    "links_too_many",
    "post_not_found",
    "post_body_long",
    "post_body_required",
    "post_category_invalid",
    "post_images_max",
    "post_save_failed",
    "post_upload_failed",
    "post_delete_failed",
    "comment_required",
    "comment_too_long",
    "comment_not_found",
    "comment_save_failed",
    "comment_delete_failed",
    "report_invalid_target",
    "report_invalid_reason",
    "report_details_long",
    "report_not_found",
    "report_already_reviewed",
    "report_already_submitted",
    "report_save_failed",
    "reaction_failed",
    "bookmark_failed",
    "follow_failed",
  ]);

  if (knownKeys.has(message.trim())) return message.trim();
  if (code && knownKeys.has(code)) return code;

  // Supabase Auth error codes
  if (code === "invalid_credentials" || message.includes("Invalid login credentials")) {
    return "invalid_credentials";
  }
  if (code === "email_not_confirmed" || message.includes("Email not confirmed")) {
    return "email_not_confirmed";
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("User already registered") ||
    message.includes("already been registered")
  ) {
    return "email_exists";
  }
  if (code === "weak_password" || message.includes("Password should be")) {
    return "weak_password";
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit") ||
    message.includes("For security purposes")
  ) {
    return "rate_limited";
  }
  if (code === "same_password") {
    return "invalid_input";
  }

  // PostgREST / Postgres constraint errors
  if (code === "23505" || message.includes("duplicate key")) {
    if (message.includes("username") || message.includes("profiles_username")) {
      return "username_taken";
    }
    if (message.includes("verification_requests_one_pending_per_user")) {
      return "request_pending";
    }
    if (message.includes("reports_reporter_target_open_unique")) {
      return "report_already_submitted";
    }
    return "invalid_input";
  }
  if (code === "42501" || message.includes("row-level security")) {
    return "not_authorized";
  }
  if (code === "23514" || code === "23503") {
    return "invalid_input";
  }

  return null;
}

export function getErrorMessage(
  dict: Dictionary,
  error: unknown,
  fallback = "unexpected",
): string {
  const key = getRawErrorKey(error) ?? fallback;
  const errors = dict.errors as Record<string, string>;
  return errors[key] ?? errors[fallback] ?? errors.unknown ?? "Error";
}
