"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { Alert, Button, buttonVariants } from "@midad/ui";
import type { ChallengeStatus } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  deleteChallengeAction,
  setChallengeStatusAction,
} from "@/modules/challenges/actions";

export function ChallengeManagePanel({
  locale,
  dict,
  challengeId,
  status,
  canDelete,
}: {
  locale: Locale;
  dict: Dictionary;
  challengeId: string;
  status: ChallengeStatus;
  canDelete: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    setChallengeStatusAction,
    initialFormState,
  );
  const [deleteState, deleteFormAction, deletePending] = useActionState(
    deleteChallengeAction,
    initialFormState,
  );
  const t = dict.challenges.detail;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold">{t.managerTitle}</h2>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          {t.managerHint}
        </p>
      </div>

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {deleteState.status === "error" && deleteState.message ? (
        <Alert variant="destructive">{deleteState.message}</Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {status === "draft" ? (
          <form action={formAction}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="challengeId" value={challengeId} />
            <Button type="submit" name="status" value="open" disabled={pending}>
              {t.publishButton}
            </Button>
          </form>
        ) : null}

        {status === "open" ? (
          <form action={formAction}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="challengeId" value={challengeId} />
            <Button type="submit" name="status" value="voting" disabled={pending}>
              {t.startVotingButton}
            </Button>
          </form>
        ) : null}

        {status === "voting" ? (
          <form action={formAction}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="challengeId" value={challengeId} />
            <Button type="submit" name="status" value="closed" disabled={pending}>
              {t.finalizeButton}
            </Button>
          </form>
        ) : null}

        {status !== "closed" ? (
          <Link
            href={`/${locale}/challenges/${challengeId}/edit`}
            className={buttonVariants({ variant: "outline" })}
          >
            <Pencil aria-hidden="true" />
            {t.editButton}
          </Link>
        ) : null}

        {canDelete ? (
          <form
            action={deleteFormAction}
            onSubmit={(event) => {
              if (!window.confirm(t.deleteConfirm)) event.preventDefault();
            }}
          >
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="challengeId" value={challengeId} />
            <Button
              type="submit"
              variant="outline"
              disabled={deletePending}
              className="text-[var(--destructive)]"
            >
              <Trash2 aria-hidden="true" />
              {deletePending ? t.deleting : t.deleteButton}
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
