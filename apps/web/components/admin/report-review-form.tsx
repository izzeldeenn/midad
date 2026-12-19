"use client";

import { useActionState } from "react";
import { Check, ShieldOff, X } from "lucide-react";
import { Alert, Button, Field, Textarea } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { reviewReportAction } from "@/modules/admin/actions";

export function ReportReviewForm({
  locale,
  dict,
  reportId,
}: {
  locale: Locale;
  dict: Dictionary;
  reportId: string;
}) {
  const [state, formAction, pending] = useActionState(
    reviewReportAction,
    initialFormState,
  );
  const t = dict.admin;

  if (state.status === "success") {
    return <Alert variant="success">{state.message}</Alert>;
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="reportId" value={reportId} />
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      <Field label={t.reportNoteLabel} htmlFor={`report-note-${reportId}`}>
        <Textarea
          id={`report-note-${reportId}`}
          name="note"
          placeholder={t.reportNotePlaceholder}
          maxLength={500}
          rows={2}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="action"
          value="dismiss"
          variant="outline"
          size="sm"
          disabled={pending}
        >
          <X className="size-3.5" aria-hidden="true" />
          {pending ? t.reportReviewing : t.reportDismiss}
        </Button>
        <Button
          type="submit"
          name="action"
          value="resolve"
          size="sm"
          disabled={pending}
        >
          <Check className="size-3.5" aria-hidden="true" />
          {pending ? t.reportReviewing : t.reportResolve}
        </Button>
        <Button
          type="submit"
          name="action"
          value="remove_content"
          variant="destructive"
          size="sm"
          disabled={pending}
        >
          <ShieldOff className="size-3.5" aria-hidden="true" />
          {pending ? t.reportReviewing : t.reportRemove}
        </Button>
      </div>
    </form>
  );
}
