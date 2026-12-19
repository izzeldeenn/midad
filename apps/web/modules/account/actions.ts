"use server";

import { redirect } from "next/navigation";
import { getActionContext } from "@/lib/action-utils";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeUserStorageFolders } from "@/lib/storage";
import { formString, type FormState } from "@/lib/validation";

export async function deleteAccountAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);
  const confirmation = formString(formData, "confirmation").trim();

  if (confirmation !== "DELETE") {
    return { status: "error", message: dict.settings.account.deleteMismatch };
  }

  const session = await getSession();
  if (!session.configured || !session.supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { status: "error", message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("account:delete", session.user.id, 3, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { status: "error", message: dict.errors.service_role_missing };
  }

  await removeUserStorageFolders(admin, session.user.id);

  const { error } = await admin.auth.admin.deleteUser(session.user.id);
  if (error) {
    return { status: "error", message: dict.errors.delete_failed };
  }

  await session.supabase.auth.signOut();
  redirect(`/${locale}/login?deleted=1`);
}
