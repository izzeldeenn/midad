"use server";

import { redirect } from "next/navigation";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@midad/shared";
import { getActionContext } from "@/lib/action-utils";
import { getErrorMessage } from "@/lib/errors";
import { enforceIpRateLimit } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  formString,
  parseWithSchema,
  safeNextPath,
  type FormState,
} from "@/lib/validation";

export async function loginAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);

  const parsed = parseWithSchema(
    loginSchema,
    {
      email: formString(formData, "email"),
      password: formString(formData, "password"),
      locale: formString(formData, "locale") || locale,
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!(await enforceIpRateLimit("auth:login", 15, 60_000))) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  const next = safeNextPath(formString(formData, "next"), locale);
  redirect(next);
}

export async function registerAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);

  const acceptTermsRaw = formData.get("acceptTerms");
  const parsed = parseWithSchema(
    registerSchema,
    {
      displayName: formString(formData, "displayName"),
      username: formString(formData, "username"),
      email: formString(formData, "email"),
      password: formString(formData, "password"),
      membershipType: formString(formData, "membershipType"),
      locale: formString(formData, "locale") || locale,
      acceptTerms: typeof acceptTermsRaw === "string" ? acceptTermsRaw : undefined,
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!(await enforceIpRateLimit("auth:register", 5, 10 * 60_000))) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }

  const { data: available, error: availabilityError } = await supabase.rpc(
    "is_username_available",
    { p_username: parsed.data.username },
  );
  if (availabilityError) {
    return {
      status: "error",
      message: getErrorMessage(dict, availabilityError),
    };
  }
  if (available === false) {
    return { status: "error", message: dict.errors.username_taken };
  }

  const siteUrl = getSiteUrl();
  const redirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent(
    `/${locale}/onboarding`,
  )}&locale=${locale}`;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        display_name: parsed.data.displayName,
        username: parsed.data.username,
        membership_type: parsed.data.membershipType,
        locale,
      },
    },
  });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  // When email enumeration protection is enabled, an existing email returns
  // a user with no identities instead of an error.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { status: "error", message: dict.errors.email_exists };
  }

  if (data.session) {
    redirect(`/${locale}/onboarding`);
  }

  return { status: "success" };
}

export async function forgotPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);

  const parsed = parseWithSchema(
    forgotPasswordSchema,
    {
      email: formString(formData, "email"),
      locale: formString(formData, "locale") || locale,
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!(await enforceIpRateLimit("auth:forgot", 5, 15 * 60_000))) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }

  const siteUrl = getSiteUrl();
  const redirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent(
    `/${locale}/reset-password`,
  )}&locale=${locale}`;

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo },
  );

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  return { status: "success" };
}

export async function resetPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { locale, dict } = await getActionContext(formData);

  const parsed = parseWithSchema(
    resetPasswordSchema,
    {
      password: formString(formData, "password"),
      confirmPassword: formString(formData, "confirmPassword"),
      locale: formString(formData, "locale") || locale,
    },
    dict,
  );
  if (!parsed.success) {
    return { status: "error", message: parsed.message };
  }

  if (!(await enforceIpRateLimit("auth:reset", 10, 15 * 60_000))) {
    return { status: "error", message: dict.errors.rate_limited };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { status: "error", message: dict.errors.supabase_not_configured };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: dict.auth.reset.invalidLink };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: getErrorMessage(dict, error) };
  }

  await supabase.auth.signOut();
  redirect(`/${locale}/login?reset=1`);
}

const OAUTH_PROVIDERS = ["google", "x", "facebook"] as const;
type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

function isOAuthProvider(value: string): value is OAuthProvider {
  return (OAUTH_PROVIDERS as readonly string[]).includes(value);
}

export async function oauthSignInAction(formData: FormData): Promise<void> {
  const { locale } = await getActionContext(formData);

  const provider = formString(formData, "provider");
  if (!isOAuthProvider(provider)) {
    redirect(`/${locale}/login?error=callback`);
  }

  if (!(await enforceIpRateLimit(`auth:${provider}`, 10, 60_000))) {
    redirect(`/${locale}/login?error=callback`);
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect(`/${locale}/login?error=config`);
  }

  const nextRaw = formString(formData, "next");
  const next = safeNextPath(nextRaw, locale);
  const redirectTo = `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(next)}&locale=${locale}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo },
  });

  if (error) {
    redirect(`/${locale}/login?error=callback`);
  }

  if (data.url) {
    redirect(data.url);
  }

  redirect(`/${locale}/login?error=config`);
}

export async function signOutAction(formData: FormData): Promise<void> {
  const { locale } = await getActionContext(formData);
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect(`/${locale}`);
}
