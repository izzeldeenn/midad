"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import { deletePostAction } from "@/modules/community/actions";

export function DeletePostButton({
  locale,
  dict,
  postId,
}: {
  locale: Locale;
  dict: Dictionary;
  postId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deletePostAction,
    initialFormState,
  );
  const t = dict.community.post;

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
      <input type="hidden" name="postId" value={postId} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending}
        className="text-[var(--destructive)]"
      >
        <Trash2 aria-hidden="true" />
        {pending ? t.deleting : t.deletePost}
      </Button>
      {state.status === "error" && state.message ? (
        <span role="alert" className="text-xs text-[var(--destructive)]">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
