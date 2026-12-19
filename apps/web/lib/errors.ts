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
    "challenge_not_found",
    "challenge_title_short",
    "challenge_title_long",
    "challenge_description_required",
    "challenge_description_long",
    "challenge_rules_long",
    "challenge_dates_invalid",
    "challenge_date_invalid",
    "challenge_submissions_before_start",
    "challenge_voting_before_submissions",
    "challenge_deadline_passed",
    "challenge_not_open",
    "challenge_already_submitted",
    "challenge_artwork_already_submitted",
    "challenge_artwork_not_public",
    "challenge_category_mismatch",
    "challenge_save_failed",
    "challenge_delete_failed",
    "challenge_invalid_transition",
    "challenge_vote_limit_reached",
    "challenge_voting_not_open",
    "challenge_vote_failed",
    "challenge_submission_failed",
    "challenge_submission_not_found",
    "challenge_cannot_vote_own",
    "challenge_scope_not_allowed",
    "challenge_statement_long",
    "challenge_votes_invalid",
    "challenge_closed_edit",
    "critique_request_exists",
    "critique_request_not_found",
    "critique_request_closed",
    "critique_focus_invalid",
    "critique_axis_invalid",
    "critique_note_long",
    "critique_required",
    "critique_body_long",
    "critique_save_failed",
    "critique_not_found",
    "critique_delete_failed",
    "critique_helpful_failed",
    "exhibition_not_found",
    "exhibition_title_short",
    "exhibition_title_long",
    "exhibition_description_required",
    "exhibition_description_long",
    "exhibition_curator_note_long",
    "exhibition_date_invalid",
    "exhibition_dates_invalid",
    "exhibition_save_failed",
    "exhibition_delete_failed",
    "exhibition_invalid_transition",
    "exhibition_empty",
    "exhibition_artwork_exists",
    "exhibition_artwork_not_public",
    "exhibition_artwork_not_found",
    "exhibition_artwork_failed",
    "exhibition_scope_not_allowed",
    "ambassador_user_not_found",
    "ambassador_department_not_found",
    "ambassador_term_invalid",
    "ambassador_already_appointed",
    "ambassador_not_found",
    "ambassador_bio_long",
    "ambassador_username_invalid",
    "ambassador_appoint_failed",
    "ambassador_remove_failed",
    "learning_delete_failed",
    "learning_not_authorized",
    "learning_path_not_found",
    "learning_save_failed",
    "learning_status_invalid",
    "learning_title_long",
    "learning_title_short",
    "lesson_bookmark_failed",
    "lesson_content_long",
    "lesson_content_required",
    "lesson_duration_invalid",
    "lesson_external_url_invalid",
    "lesson_not_found",
    "lesson_progress_failed",
    "lesson_rating_failed",
    "lesson_rating_invalid",
    "lesson_storage_failed",
    "resource_delete_failed",
    "resource_file_invalid",
    "resource_file_too_large",
    "resource_file_type_invalid",
    "resource_not_found",
    "resource_save_failed",
    "resource_target_required",
    "resource_title_long",
    "resource_title_required",
    "resource_url_invalid",
    "resource_url_long",
    "product_not_found",
    "product_title_short",
    "product_title_long",
    "product_description_long",
    "product_type_invalid",
    "product_price_invalid",
    "product_status_invalid",
    "product_inquiry_required",
    "product_inquiry_long",
    "product_images_max",
    "product_save_failed",
    "product_delete_failed",
    "product_upload_failed",
    "product_inquiry_failed",
    "product_storage_failed",
    "project_not_found",
    "project_title_short",
    "project_title_long",
    "project_description_long",
    "project_status_invalid",
    "project_members_invalid",
    "project_deadline_invalid",
    "project_skill_invalid",
    "project_skill_long",
    "project_skills_max",
    "project_message_required",
    "project_message_long",
    "project_message_invalid",
    "project_application_not_found",
    "project_application_exists",
    "project_application_reviewed",
    "project_not_open",
    "project_already_member",
    "project_full",
    "project_save_failed",
    "project_delete_failed",
    "project_apply_failed",
    "project_review_failed",
    "project_status_failed",
    "event_not_found",
    "event_title_short",
    "event_title_long",
    "event_description_required",
    "event_description_long",
    "event_location_short",
    "event_location_long",
    "event_date_invalid",
    "event_dates_invalid",
    "event_capacity_invalid",
    "event_university_invalid",
    "event_status_invalid",
    "event_not_open",
    "event_registration_closed",
    "event_full",
    "event_save_failed",
    "event_delete_failed",
    "event_registration_failed",
    "event_registration_cancel_failed",
    "event_media_save_failed",
    "event_media_delete_failed",
    "event_upload_failed",
    "event_images_max",
    "game_invalid",
    "game_score_invalid",
    "game_score_save_failed",
    "invalid_decision",
    "not_authorized",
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
    if (message.includes("challenge_submissions_one_per_user")) {
      return "challenge_already_submitted";
    }
    if (message.includes("challenge_submissions_one_artwork_per_challenge")) {
      return "challenge_artwork_already_submitted";
    }
    if (message.includes("critique_requests_one_open_per_artwork")) {
      return "critique_request_exists";
    }
    if (message.includes("exhibition_artworks_exhibition_artwork_unique")) {
      return "exhibition_artwork_exists";
    }
    if (message.includes("department_ambassadors_user_department_unique")) {
      return "ambassador_already_appointed";
    }
    if (message.includes("project_applications_project_applicant_unique") || message.includes("project_applications_project_id_applicant_id_key")) {
      return "project_application_exists";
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
