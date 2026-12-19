"use server";

import { revalidatePath } from "next/cache";
import {
  MEMBERSHIP_TYPES,
  profileSchema,
  verificationRequestSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { getSession } from "@/lib/session";
import {
  dictionaryError,
  formBoolean,
  formNullableString,
  formString,
  formStringArray,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

export async function updateProfileAction(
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

  const parsed = parseWithSchema(
    profileSchema,
    {
      displayName: formString(formData, "displayName"),
      username: formString(formData, "username"),
      bio: formString(formData, "bio"),
      universityId: formNullableString(formData, "universityId"),
      facultyId: formNullableString(formData, "facultyId"),
      departmentId: formNullableString(formData, "departmentId"),
      academicYear: formNullableString(formData, "academicYear") ?? "",
      locale: formString(formData, "preferredLocale"),
      isPublic: formBoolean(formData, "isPublic"),
      showUniversity: formBoolean(formData, "showUniversity"),
    },
    dict,
  );

  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (parsed.data.username !== session.profile.username) {
    const { data: available, error: availabilityError } =
      await session.supabase.rpc("is_username_available", {
        p_username: parsed.data.username,
      });
    if (availabilityError) {
      return {
        status: "error",
        message: getErrorMessage(dict, availabilityError),
      };
    }
    if (available === false) {
      return { status: "error", message: dict.errors.username_taken };
    }
  }

  const { error } = await session.supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      username: parsed.data.username,
      bio: parsed.data.bio,
      university_id: parsed.data.universityId ?? null,
      faculty_id: parsed.data.facultyId ?? null,
      department_id: parsed.data.departmentId ?? null,
      academic_year: parsed.data.academicYear ?? null,
      locale: parsed.data.locale,
      is_public: parsed.data.isPublic ?? true,
      show_university: parsed.data.showUniversity ?? true,
    })
    .eq("id", session.user.id);

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  revalidatePath(`/${locale}/settings/profile`);
  revalidatePath(`/${locale}/u/${session.profile.username}`);
  revalidatePath(`/${locale}/u/${parsed.data.username}`);

  return { status: "success", message: dict.settings.profile.updated };
}

export async function updateMembershipsAction(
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

  const selected = formStringArray(formData, "membershipTypes").filter((value) =>
    (MEMBERSHIP_TYPES as readonly string[]).includes(value),
  );

  if (selected.length === 0) {
    return { status: "error", message: dict.errors.membership_required };
  }

  const { error } = await session.supabase.rpc("set_my_memberships", {
    p_types: selected,
  });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  revalidatePath(`/${locale}/settings/memberships`);
  if (session.profile.username) {
    revalidatePath(`/${locale}/u/${session.profile.username}`);
  }

  return { status: "success", message: dict.settings.memberships.updated };
}

export async function submitVerificationAction(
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

  const parsed = parseWithSchema(
    verificationRequestSchema,
    {
      universityId: formString(formData, "universityId"),
      facultyId: formString(formData, "facultyId"),
      departmentId: formString(formData, "departmentId"),
      academicYear: formString(formData, "academicYear"),
      method: formString(formData, "method") || "manual",
      note: formString(formData, "note") || undefined,
    },
    dict,
  );

  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (
    !parsed.data.universityId ||
    !parsed.data.facultyId ||
    !parsed.data.departmentId
  ) {
    return {
      status: "error",
      message: dictionaryError(dict, "invalid_affiliation"),
    };
  }

  const { error } = await session.supabase
    .from("verification_requests")
    .insert({
      user_id: session.user.id,
      university_id: parsed.data.universityId,
      faculty_id: parsed.data.facultyId,
      department_id: parsed.data.departmentId,
      academic_year: parsed.data.academicYear,
      method: parsed.data.method,
      note: parsed.data.note ?? null,
    });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  revalidatePath(`/${locale}/settings/memberships`);
  revalidatePath(`/${locale}/admin`);

  return {
    status: "success",
    message: dict.settings.memberships.requestSubmitted,
  };
}
