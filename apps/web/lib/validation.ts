import type { z } from "zod";
import type { Dictionary } from "@/lib/i18n/types";
import { isSafeInternalPath } from "@/lib/security";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export const initialFormState: FormState = { status: "idle" };

export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function formNullableString(
  formData: FormData,
  key: string,
): string | null {
  const value = formString(formData, key).trim();
  return value.length > 0 ? value : null;
}

export function formBoolean(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function formStringArray(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((value): value is string => typeof value === "string");
}

export function dictionaryError(
  dict: Dictionary,
  key: string | null | undefined,
  fallback = "invalid_input",
): string {
  const errors = dict.errors as Record<string, string>;
  if (key && errors[key]) return errors[key];
  return errors[fallback] ?? errors.unknown ?? key ?? "Error";
}

export function parseWithSchema<T extends z.ZodType>(
  schema: T,
  input: unknown,
  dict: Dictionary,
): { success: true; data: z.infer<T> } | { success: false; message: string } {
  const result = schema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const key = result.error.issues[0]?.message;
  return { success: false, message: dictionaryError(dict, key) };
}

export function safeNextPath(raw: string | null | undefined, locale: string): string {
  if (isSafeInternalPath(raw)) {
    return raw;
  }
  return `/${locale}`;
}
