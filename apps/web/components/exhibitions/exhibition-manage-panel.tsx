"use client";

import { useActionState } from "react";
import { Archive, Eye, RotateCcw, Trash2 } from "lucide-react";
import { Alert, Button } from "@midad/ui";
import type { ExhibitionStatus } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  deleteExhibitionAction,
  setExhibitionStatusAction,
} from "@/modules/exhibitions/actions";

function StatusActionButton({
  locale,
  exhibitionId,
  status,
  label,
  icon,
}: {
  locale: Locale;
  exhibitionId: string;
  status: "published" | "archived";
  label: string;
  icon: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(
    setExhibitionStatusAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="exhibitionId" value={exhibitionId} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" size="sm" disabled={pending}>
        {icon}
        {label}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

function DeleteDraftButton({
  locale,
  dict,
  exhibitionId,
}: {
  locale: Locale;
  dict: Dictionary;
  exhibitionId: string;
}) {
  const [state, formAction, pending] = useActionState(
    deleteExhibitionAction,
    initialFormState,
  );
  const t = dict.exhibitions.detail;
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm(t.deleteConfirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="exhibitionId" value={exhibitionId} />
      <Button type="submit" size="sm" variant="destructive" disabled={pending}>
        <Trash2 aria-hidden="true" />
        {t.deleteButton}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}

export function ExhibitionManagePanel({
  locale,
  dict,
  exhibitionId,
  status,
}: {
  locale: Locale;
  dict: Dictionary;
  exhibitionId: string;
  status: ExhibitionStatus;
}) {
  const t = dict.exhibitions.detail;

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--muted-foreground)]">{t.publishHint}</p>
      <div className="flex flex-wrap items-start gap-2">
        {status === "draft" ? (
          <StatusActionButton
            locale={locale}
            exhibitionId={exhibitionId}
            status="published"
            label={t.publishButton}
            icon={<Eye aria-hidden="true" />}
          />
        ) : null}
        {status === "published" ? (
          <StatusActionButton
            locale={locale}
            exhibitionId={exhibitionId}
            status="archived"
            label={t.archiveButton}
            icon={<Archive aria-hidden="true" />}
          />
        ) : null}
        {status === "archived" ? (
          <StatusActionButton
            locale={locale}
            exhibitionId={exhibitionId}
            status="published"
            label={t.republishButton}
            icon={<RotateCcw aria-hidden="true" />}
          />
        ) : null}
        {status === "draft" ? (
          <DeleteDraftButton
            locale={locale}
            dict={dict}
            exhibitionId={exhibitionId}
          />
        ) : null}
      </div>
    </div>
  );
}
