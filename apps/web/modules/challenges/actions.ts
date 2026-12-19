"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  challengeIdSchema,
  challengeSchema,
  challengeStatusSchema,
  challengeSubmissionSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { fetchChallengeDetail } from "@/lib/challenges";
import { getErrorMessage } from "@/lib/errors";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession, isAdminSession, isModeratorSession } from "@/lib/session";
import {
  dictionaryError,
  formNullableString,
  formString,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

async function resolveActionContext(localeRaw: string): Promise<{
  locale: Locale;
  dict: Dictionary;
}> {
  const locale = isLocale(localeRaw) ? localeRaw : defaultLocale;
  const dict = await getDictionary(locale);
  return { locale, dict };
}

type SupabaseSessionClient = NonNullable<
  Awaited<ReturnType<typeof getSession>>["supabase"]
>;

interface ParsedChallengeFields {
  title: string;
  description: string;
  rules: string | null;
  categoryId: string | null;
  universityId: string | null;
  startsAt: string;
  submissionsDeadlineAt: string;
  votingDeadlineAt: string | null;
  maxVotesPerUser: number;
}

async function parseChallengeFields(
  formData: FormData,
  dict: Dictionary,
  supabase: SupabaseSessionClient,
): Promise<
  | { success: true; data: ParsedChallengeFields }
  | { success: false; message: string }
> {
  const maxVotesRaw = Number.parseInt(formString(formData, "maxVotesPerUser"), 10);

  const parsed = parseWithSchema(
    challengeSchema,
    {
      title: formString(formData, "title"),
      description: formString(formData, "description"),
      rules: formNullableString(formData, "rules"),
      categoryId: formNullableString(formData, "categoryId"),
      universityId: formNullableString(formData, "universityId"),
      startsAt: formString(formData, "startsAt"),
      submissionsDeadlineAt: formString(formData, "submissionsDeadlineAt"),
      votingDeadlineAt: formNullableString(formData, "votingDeadlineAt"),
      maxVotesPerUser: Number.isNaN(maxVotesRaw) ? 0 : maxVotesRaw,
    },
    dict,
  );
  if (!parsed.success) return parsed;

  if (parsed.data.categoryId) {
    const { data: category } = await supabase
      .from("artwork_categories")
      .select("id")
      .eq("id", parsed.data.categoryId)
      .maybeSingle();
    if (!category) {
      return {
        success: false,
        message: dictionaryError(dict, "post_category_invalid"),
      };
    }
  }

  if (parsed.data.universityId) {
    const { data: university } = await supabase
      .from("universities")
      .select("id")
      .eq("id", parsed.data.universityId)
      .maybeSingle();
    if (!university) {
      return {
        success: false,
        message: dictionaryError(dict, "invalid_input"),
      };
    }
  }

  return {
    success: true,
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      rules: parsed.data.rules,
      categoryId: parsed.data.categoryId,
      universityId: parsed.data.universityId,
      startsAt: new Date(parsed.data.startsAt).toISOString(),
      submissionsDeadlineAt: new Date(
        parsed.data.submissionsDeadlineAt,
      ).toISOString(),
      votingDeadlineAt: parsed.data.votingDeadlineAt
        ? new Date(parsed.data.votingDeadlineAt).toISOString()
        : null,
      maxVotesPerUser: parsed.data.maxVotesPerUser,
    },
  };
}

function hasGlobalStaffRole(session: Awaited<ReturnType<typeof getSession>>): boolean {
  return session.roles.some((role) =>
    ["administrator", "global_moderator"].includes(role.slug),
  );
}

function canModerateChallengeScope(
  session: Awaited<ReturnType<typeof getSession>>,
  universityId: string | null,
): boolean {
  if (hasGlobalStaffRole(session)) return true;
  if (!universityId) return false;
  return session.roles.some(
    (role) =>
      role.slug === "university_moderator" &&
      role.universityId === universityId,
  );
}

function revalidateChallengePaths(locale: Locale, challengeId?: string) {
  revalidatePath(`/${locale}/challenges`);
  if (challengeId) {
    revalidatePath(`/${locale}/challenges/${challengeId}`);
    revalidatePath(`/${locale}/challenges/${challengeId}/edit`);
  }
}

export async function createChallengeAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!isModeratorSession(session)) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  if (!enforceUserRateLimit("challenges:create", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = await parseChallengeFields(formData, dict, session.supabase);
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!canModerateChallengeScope(session, parsed.data.universityId)) {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_scope_not_allowed"),
    };
  }

  const { data: inserted, error } = await session.supabase
    .from("challenges")
    .insert({
      created_by: session.user.id,
      university_id: parsed.data.universityId,
      category_id: parsed.data.categoryId,
      title: parsed.data.title,
      description: parsed.data.description,
      rules: parsed.data.rules,
      status: "draft",
      starts_at: parsed.data.startsAt,
      submissions_deadline_at: parsed.data.submissionsDeadlineAt,
      voting_deadline_at: parsed.data.votingDeadlineAt,
      max_votes_per_user: parsed.data.maxVotesPerUser,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "challenge_save_failed"),
    };
  }

  const challengeId = (inserted as { id: string }).id;
  revalidateChallengePaths(locale, challengeId);
  redirect(`/${locale}/challenges/${challengeId}?created=1`);
}

export async function updateChallengeAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:update", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    challengeIdSchema,
    formString(formData, "challengeId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const challengeId = parsedId.data;

  const existing = await fetchChallengeDetail(session.supabase, challengeId);
  if (!existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_not_found"),
    };
  }
  if (!existing.isManager) {
    return { status: "error", message: dict.errors.not_authorized };
  }
  if (existing.status === "closed") {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_closed_edit"),
    };
  }

  const parsed = await parseChallengeFields(formData, dict, session.supabase);
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (
    parsed.data.universityId !== existing.universityId &&
    !canModerateChallengeScope(session, parsed.data.universityId)
  ) {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_scope_not_allowed"),
    };
  }

  const inVoting = existing.status === "voting";
  const { error } = await session.supabase
    .from("challenges")
    .update({
      university_id: parsed.data.universityId,
      category_id: parsed.data.categoryId,
      title: parsed.data.title,
      description: parsed.data.description,
      rules: parsed.data.rules,
      starts_at: inVoting ? existing.startsAt : parsed.data.startsAt,
      submissions_deadline_at: inVoting
        ? existing.submissionsDeadlineAt
        : parsed.data.submissionsDeadlineAt,
      voting_deadline_at: inVoting
        ? existing.votingDeadlineAt
        : parsed.data.votingDeadlineAt,
      max_votes_per_user: inVoting
        ? existing.maxVotesPerUser
        : parsed.data.maxVotesPerUser,
    })
    .eq("id", challengeId);

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "challenge_save_failed"),
    };
  }

  revalidateChallengePaths(locale, challengeId);
  redirect(`/${locale}/challenges/${challengeId}?updated=1`);
}

export async function deleteChallengeAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:delete", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    challengeIdSchema,
    formString(formData, "challengeId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const challengeId = parsedId.data;

  const existing = await fetchChallengeDetail(session.supabase, challengeId);
  if (!existing) {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_not_found"),
    };
  }

  const canDelete =
    (existing.createdBy === session.user.id && existing.status === "draft") ||
    isAdminSession(session);
  if (!canDelete) {
    return { status: "error", message: dict.errors.not_authorized };
  }

  const { error } = await session.supabase
    .from("challenges")
    .delete()
    .eq("id", challengeId);

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "challenge_delete_failed"),
    };
  }

  revalidateChallengePaths(locale, challengeId);
  redirect(`/${locale}/challenges?deleted=1`);
}

export async function setChallengeStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:status", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsedId = parseWithSchema(
    challengeIdSchema,
    formString(formData, "challengeId"),
    dict,
  );
  if (!parsedId.success) {
    return { status: "error", message: parsedId.message };
  }
  const parsedStatus = challengeStatusSchema.safeParse(formString(formData, "status"));
  if (!parsedStatus.success) {
    return {
      status: "error",
      message: dictionaryError(dict, "challenge_invalid_transition"),
    };
  }

  const { error } = await session.supabase.rpc("set_challenge_status", {
    p_challenge_id: parsedId.data,
    p_status: parsedStatus.data,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "challenge_invalid_transition"),
    };
  }

  revalidateChallengePaths(locale, parsedId.data);
  redirect(`/${locale}/challenges/${parsedId.data}?managed=1`);
}

export async function submitChallengeEntryAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user || !session.profile) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:submit", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    challengeSubmissionSchema,
    {
      challengeId: formString(formData, "challengeId"),
      artworkId: formString(formData, "artworkId"),
      statement: formNullableString(formData, "statement"),
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { error } = await session.supabase.rpc("submit_challenge_entry", {
    p_challenge_id: parsed.data.challengeId,
    p_artwork_id: parsed.data.artworkId,
    p_statement: parsed.data.statement,
  });

  if (error) {
    return {
      status: "error",
      message: getErrorMessage(dict, error, "challenge_submission_failed"),
    };
  }

  revalidateChallengePaths(locale, parsed.data.challengeId);
  redirect(`/${locale}/challenges/${parsed.data.challengeId}?submitted=1`);
}

export async function withdrawChallengeSubmissionAction(
  localeRaw: string,
  submissionId: string,
  challengeId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { locale, dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:withdraw", session.user.id, 30, 10 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = challengeIdSchema.safeParse(submissionId);
  if (!parsedId.success) {
    return {
      ok: false,
      message: dictionaryError(dict, "challenge_submission_not_found"),
    };
  }

  const { error } = await session.supabase.rpc("withdraw_challenge_submission", {
    p_submission_id: parsedId.data,
  });

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "challenge_submission_failed"),
    };
  }

  if (challengeId) revalidateChallengePaths(locale, challengeId);
  return { ok: true };
}

export async function toggleChallengeVoteAction(
  localeRaw: string,
  submissionId: string,
): Promise<
  | { ok: true; voted: boolean; voteCount: number; viewerVoteCount: number }
  | { ok: false; message: string }
> {
  const { dict } = await resolveActionContext(localeRaw);
  const session = await getSession();

  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("challenges:vote", session.user.id, 120, 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsedId = challengeIdSchema.safeParse(submissionId);
  if (!parsedId.success) {
    return {
      ok: false,
      message: dictionaryError(dict, "challenge_submission_not_found"),
    };
  }

  const { data, error } = await session.supabase.rpc("toggle_challenge_vote", {
    p_submission_id: parsedId.data,
  });

  if (error) {
    return {
      ok: false,
      message: getErrorMessage(dict, error, "challenge_vote_failed"),
    };
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { voted?: boolean; vote_count?: number; viewer_vote_count?: number }
    | undefined;

  return {
    ok: true,
    voted: Boolean(row?.voted),
    voteCount: Number(row?.vote_count ?? 0),
    viewerVoteCount: Number(row?.viewer_vote_count ?? 0),
  };
}
