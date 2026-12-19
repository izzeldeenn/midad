"use client";

import { useActionState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
} from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { updateProfileImageAction } from "@/modules/settings/actions";
import { Avatar } from "@/components/ui/avatar";

function ImageUploadBlock({
  kind,
  locale,
  dict,
  displayName,
  hint,
  label,
  currentUrl,
}: {
  kind: "avatar" | "cover";
  locale: Locale;
  dict: Dictionary;
  displayName: string;
  hint: string;
  label: string;
  currentUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    updateProfileImageAction,
    initialFormState,
  );
  const t = dict.settings.profile;
  const inputId = `profile-image-${kind}`;

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border)] p-4">
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="shrink-0">
          {kind === "avatar" ? (
            <Avatar name={displayName} src={currentUrl} size="xl" />
          ) : (
            <div className="flex h-24 w-44 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--muted)]/40">
              {currentUrl ? (
                <img
                  decoding="async"
                  loading="lazy"
                  src={currentUrl}
                  alt={label}
                  className="size-full object-cover"
                />
              ) : (
                <span className="text-xs text-[var(--muted-foreground)]">
                  {label}
                </span>
              )}
            </div>
          )}
        </div>

        <form action={formAction} className="min-w-0 flex-1 space-y-3">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="kind" value={kind} />
          <Field label={label} htmlFor={inputId} hint={hint}>
            <Input
              id={inputId}
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp,image/avif"
              required
              className="h-auto cursor-pointer py-2 text-xs file:me-3 file:rounded-md file:border-0 file:bg-[var(--muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--foreground)]"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? t.uploading : t.uploadImage}
            </Button>
            {currentUrl ? (
              <Button
                type="submit"
                name="intent"
                value="remove"
                variant="outline"
                size="sm"
                disabled={pending}
                formNoValidate
              >
                {t.removeImage}
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}

export function ProfileImagesForm({
  locale,
  dict,
  displayName,
  avatarUrl,
  coverUrl,
}: {
  locale: Locale;
  dict: Dictionary;
  displayName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
}) {
  const t = dict.settings.profile;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.imagesTitle}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.imagesSubtitle}
        </p>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ImageUploadBlock
          kind="avatar"
          locale={locale}
          dict={dict}
          displayName={displayName}
          hint={t.avatarHint}
          label={t.avatarLabel}
          currentUrl={avatarUrl}
        />
        <ImageUploadBlock
          kind="cover"
          locale={locale}
          dict={dict}
          displayName={displayName}
          hint={t.coverHint}
          label={t.coverLabel}
          currentUrl={coverUrl}
        />
      </CardContent>
    </Card>
  );
}
