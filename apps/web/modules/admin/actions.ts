"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { getSession } from "@/lib/session";
import { formString, type FormState } from "@/lib/validation";

export async function reviewVerificationAction(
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

  const requestId = formString(formData, "requestId");
  const decision = formString(formData, "decision");
  const note = formString(formData, "note").trim();

  if (decision !== "approved" && decision !== "rejected") {
    return { status: "error", message: dict.errors.invalid_decision };
  }
  if (!requestId) {
    return { status: "error", message: dict.errors.request_not_found };
  }

  const { error } = await session.supabase.rpc("review_verification_request", {
    p_request_id: requestId,
    p_decision: decision,
    p_note: note.length > 0 ? note : null,
  });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  revalidatePath(`/${locale}/admin`);
  revalidatePath(`/${locale}/settings/memberships`);

  return {
    status: "success",
    message:
      decision === "approved"
        ? dict.admin.reviewedApproved
        : dict.admin.reviewedRejected,
  };
}
