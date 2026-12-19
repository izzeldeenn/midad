"use client";

import { useActionState } from "react";
import { Plus, X } from "lucide-react";
import { Alert, Button, Field, Select } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  addExhibitionArtworkAction,
  removeExhibitionArtworkAction,
} from "@/modules/exhibitions/actions";

export interface CuratableArtworkOption {
  id: string;
  title: string;
  authorUsername: string;
}

export function AddExhibitionArtworkForm({
  locale,
  dict,
  exhibitionId,
  candidates,
}: {
  locale: Locale;
  dict: Dictionary;
  exhibitionId: string;
  candidates: CuratableArtworkOption[];
}) {
  const [state, formAction, pending] = useActionState(
    addExhibitionArtworkAction,
    initialFormState,
  );
  const t = dict.exhibitions.detail;

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">
        {t.noCandidateArtworks}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="exhibitionId" value={exhibitionId} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}

      <Field label={t.artworkSelectLabel} htmlFor="exhibition-artwork-select">
        <Select
          id="exhibition-artwork-select"
          name="artworkId"
          defaultValue=""
          required
        >
          <option value="" disabled>
            {t.artworkSelectPlaceholder}
          </option>
          {candidates.map((artwork) => (
            <option key={artwork.id} value={artwork.id}>
              {artwork.title} — @{artwork.authorUsername}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pending}>
          <Plus aria-hidden="true" />
          {pending ? t.adding : t.addButton}
        </Button>
      </div>
    </form>
  );
}

export function RemoveExhibitionArtworkButton({
  locale,
  dict,
  exhibitionId,
  artworkId,
  artworkTitle,
}: {
  locale: Locale;
  dict: Dictionary;
  exhibitionId: string;
  artworkId: string;
  artworkTitle: string;
}) {
  const [state, formAction, pending] = useActionState(
    removeExhibitionArtworkAction,
    initialFormState,
  );
  const t = dict.exhibitions.detail;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(t.removeConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="exhibitionId" value={exhibitionId} />
      <input type="hidden" name="artworkId" value={artworkId} />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={`${t.removeButton}: ${artworkTitle}`}
        title={state.status === "error" ? state.message : t.removeButton}
      >
        <X aria-hidden="true" />
        {t.removeButton}
      </Button>
    </form>
  );
}
