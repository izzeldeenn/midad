"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { Alert, Button, Field, Select, Textarea } from "@midad/ui";
import { MAX_CHALLENGE_STATEMENT_LENGTH } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { submitChallengeEntryAction } from "@/modules/challenges/actions";

export function SubmitEntryForm({
  locale,
  dict,
  challengeId,
  artworks,
}: {
  locale: Locale;
  dict: Dictionary;
  challengeId: string;
  artworks: Array<{ id: string; title: string }>;
}) {
  const [state, formAction, pending] = useActionState(
    submitChallengeEntryAction,
    initialFormState,
  );
  const t = dict.challenges.detail;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="challengeId" value={challengeId} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}

      <Field label={t.artworkLabel} htmlFor="entry-artwork">
        <Select id="entry-artwork" name="artworkId" required defaultValue="">
          <option value="" disabled>
            {t.artworkPlaceholder}
          </option>
          {artworks.map((artwork) => (
            <option key={artwork.id} value={artwork.id}>
              {artwork.title}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t.statementLabel} htmlFor="entry-statement">
        <Textarea
          id="entry-statement"
          name="statement"
          placeholder={t.statementPlaceholder}
          maxLength={MAX_CHALLENGE_STATEMENT_LENGTH}
          rows={3}
        />
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          <Send aria-hidden="true" className="rtl:rotate-180" />
          {pending ? t.submitting : t.submitButton}
        </Button>
      </div>
    </form>
  );
}
