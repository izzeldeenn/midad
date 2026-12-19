"use server";

import { revalidatePath } from "next/cache";
import {
  MEMBERSHIP_TYPES,
  parseCommaList,
  profileSchema,
  verificationRequestSchema,
  type ExternalLink,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import {
  processImageFile,
  removeStorageObjects,
  storagePathFromPublicUrl,
} from "@/lib/storage";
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
  if (!enforceUserRateLimit("settings:profile", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const skills = Array.from(
    new Set(
      parseCommaList(formString(formData, "skills")).map((skill) =>
        skill.replace(/\s+/g, " "),
      ),
    ),
  );

  const linkLabels = formStringArray(formData, "linkLabel");
  const linkUrls = formStringArray(formData, "linkUrl");
  const externalLinks: ExternalLink[] = [];
  const linkCount = Math.max(linkLabels.length, linkUrls.length);
  for (let index = 0; index < linkCount; index += 1) {
    const label = (linkLabels[index] ?? "").trim();
    const url = (linkUrls[index] ?? "").trim();
    if (!label && !url) continue;
    if (!label) {
      return {
        status: "error",
        message: dictionaryError(dict, "link_label_required"),
      };
    }
    if (!url) {
      return {
        status: "error",
        message: dictionaryError(dict, "link_url_required"),
      };
    }
    externalLinks.push({ label, url });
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
      skills,
      externalLinks,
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
      skills: parsed.data.skills,
      external_links: parsed.data.externalLinks,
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

export async function updateProfileImageAction(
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
  if (!enforceUserRateLimit("settings:image", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const kindRaw = formString(formData, "kind");
  if (kindRaw !== "avatar" && kindRaw !== "cover") {
    return { status: "error", message: dict.errors.invalid_input };
  }
  const kind = kindRaw;
  const column = kind === "avatar" ? "avatar_url" : "cover_url";
  const previousUrl = kind === "avatar" ? session.profile.avatar_url : session.profile.cover_url;
  const oldPath = storagePathFromPublicUrl("avatars", previousUrl);

  if (formString(formData, "intent") === "remove") {
    const { error } = await session.supabase
      .from("profiles")
      .update({ [column]: null })
      .eq("id", session.user.id);
    if (error) {
      return { status: "error", message: getErrorMessage(dict, error) };
    }
    if (oldPath) {
      await removeStorageObjects(session.supabase, "avatars", [oldPath]);
    }
    revalidatePath(`/${locale}/settings/profile`);
    revalidatePath(`/${locale}/u/${session.profile.username}`);
    return { status: "success", message: dict.settings.profile.imageRemoved };
  }

  const rawFile = formData.get("image");
  if (!(rawFile instanceof File) || rawFile.size === 0) {
    return { status: "error", message: dictionaryError(dict, "image_required") };
  }

  const processed = await processImageFile(rawFile, {
    maxDimension: kind === "avatar" ? 1024 : 2400,
  });
  if (!processed.ok) {
    return {
      status: "error",
      message: dictionaryError(dict, processed.errorKey),
    };
  }

  const path = `${session.user.id}/${kind}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${processed.extension}`;
  const { error: uploadError } = await session.supabase.storage
    .from("avatars")
    .upload(path, processed.buffer, {
      contentType: processed.contentType,
      upsert: false,
      cacheControl: "31536000",
    });

  if (uploadError) {
    return {
      status: "error",
      message: dictionaryError(dict, "artwork_upload_failed"),
    };
  }

  const publicUrl = session.supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  const { error: updateError } = await session.supabase
    .from("profiles")
    .update({ [column]: publicUrl })
    .eq("id", session.user.id);

  if (updateError) {
    await removeStorageObjects(session.supabase, "avatars", [path]);
    return { status: "error", message: getErrorMessage(dict, updateError) };
  }

  if (oldPath && oldPath !== path) {
    await removeStorageObjects(session.supabase, "avatars", [oldPath]);
  }

  revalidatePath(`/${locale}/settings/profile`);
  revalidatePath(`/${locale}/u/${session.profile.username}`);
  return { status: "success", message: dict.settings.profile.imageUpdated };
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
  if (!enforceUserRateLimit("settings:memberships", session.user.id, 30, 10 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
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
  if (!enforceUserRateLimit("settings:verification", session.user.id, 10, 60 * 60_000)) {
    return { status: "error", message: dict.errors.rate_limited };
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
