"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { onboardingSchema } from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import {
  formNullableString,
  formStringArray,
  parseWithSchema,
  type FormState,
} from "@/lib/validation";

export async function saveOnboardingAction(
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
  if (!enforceUserRateLimit("onboarding:save", session.user.id, 20, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const parsed = parseWithSchema(
    onboardingSchema,
    {
      membershipTypes: formStringArray(formData, "membershipTypes"),
      universityId: formNullableString(formData, "universityId"),
      facultyId: formNullableString(formData, "facultyId"),
      departmentId: formNullableString(formData, "departmentId"),
      academicYear: formNullableString(formData, "academicYear") ?? "",
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  const { membershipTypes, universityId, facultyId, departmentId, academicYear } =
    parsed.data;

  const { error: profileError } = await session.supabase
    .from("profiles")
    .update({
      university_id: universityId ?? null,
      faculty_id: facultyId ?? null,
      department_id: departmentId ?? null,
      academic_year: academicYear ?? null,
    })
    .eq("id", session.user.id);

  if (profileError) {
    return { status: "error", message: getErrorMessage(dict, profileError) };
  }

  const { error: membershipError } = await session.supabase.rpc(
    "set_my_memberships",
    { p_types: membershipTypes },
  );

  if (membershipError) {
    return {
      status: "error",
      message: getErrorMessage(dict, membershipError),
    };
  }

  revalidatePath(`/${locale}/onboarding`);
  revalidatePath(`/${locale}/settings/profile`);
  revalidatePath(`/${locale}/settings/memberships`);
  if (session.profile.username) {
    revalidatePath(`/${locale}/u/${session.profile.username}`);
  }
  redirect(`/${locale}/settings/profile?onboarded=1`);
}
