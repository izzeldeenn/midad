"use client";

import { useActionState } from "react";
import { Check, X } from "lucide-react";
import {
  Alert,
  Button,
  Field,
  Textarea,
} from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { reviewVerificationAction } from "@/modules/admin/actions";

export function ReviewRequestForm({
  locale,
  dict,
  requestId,
}: {
  locale: Locale;
  dict: Dictionary;
  requestId: string;
}) {
  const [state, formAction, pending] = useActionState(
    reviewVerificationAction,
    initialFormState,
  );
  const t = dict.admin;

  if (state.status === "success") {
    return (
      <Alert variant="success">
        {state.message}
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="requestId" value={requestId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field label={t.note} htmlFor={`review-note-${requestId}`}>
        <Textarea
          id={`review-note-${requestId}`}
          name="note"
          placeholder={t.reviewNotePlaceholder}
          maxLength={500}
          rows={2}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="decision"
          value="approved"
          size="sm"
          disabled={pending}
        >
          <Check className="size-3.5" aria-hidden="true" />
          {t.approve}
        </Button>
        <Button
          type="submit"
          name="decision"
          value="rejected"
          size="sm"
          variant="destructive"
          disabled={pending}
        >
          <X className="size-3.5" aria-hidden="true" />
          {t.reject}
        </Button>
      </div>
    </form>
  );
}
