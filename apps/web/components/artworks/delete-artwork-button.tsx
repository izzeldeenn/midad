"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@midad/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { deleteArtworkAction } from "@/modules/artworks/actions";

export function DeleteArtworkButton({
  locale,
  artworkId,
  dict,
}: {
  locale: string;
  artworkId: string;
  dict: Dictionary;
}) {
  const [state, formAction, pending] = useActionState(
    deleteArtworkAction,
    initialFormState,
  );
  const t = dict.artworks.management;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(t.deleteConfirm)) {
          event.preventDefault();
        }
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="artworkId" value={artworkId} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        className="text-[var(--destructive)]"
      >
        <Trash2 aria-hidden="true" />
        {pending ? t.deleting : t.delete}
      </Button>
      {state.status === "error" && state.message ? (
        <span role="alert" className="text-xs text-[var(--destructive)]">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
