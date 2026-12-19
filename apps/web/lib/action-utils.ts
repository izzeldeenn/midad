import "server-only";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Dictionary } from "@/lib/i18n/types";
import { formString } from "@/lib/validation";

export interface ActionContext {
  locale: Locale;
  dict: Dictionary;
}

export async function getActionContext(formData: FormData): Promise<ActionContext> {
  const rawLocale = formString(formData, "locale");
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const dict = await getDictionary(locale);
  return { locale, dict };
}
