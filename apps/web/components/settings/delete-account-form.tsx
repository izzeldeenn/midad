"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Button, Field, Input } from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { deleteAccountAction } from "@/modules/account/actions";

export function DeleteAccountForm({
  locale,
  dict,
}: {
  locale: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(
    deleteAccountAction,
    initialFormState,
  );
  const t = dict.settings.account;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field label={t.deleteConfirmLabel} htmlFor="delete-confirmation">
        <Input
          id="delete-confirmation"
          name="confirmation"
          dir="ltr"
          className="max-w-xs text-start"
          placeholder={t.deleteConfirmPlaceholder}
          autoComplete="off"
          required
        />
      </Field>
      <Button type="submit" variant="destructive" disabled={pending}>
        <Trash2 className="size-4" aria-hidden="true" />
        {pending ? dict.common.sending : t.deleteButton}
      </Button>
      <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
        {t.deleteHint}
      </p>
    </form>
  );
}
