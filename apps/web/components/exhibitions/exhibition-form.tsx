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
  Select,
  Textarea,
} from "@midad/ui";
import {
  MAX_EXHIBITION_CURATOR_NOTE_LENGTH,
  MAX_EXHIBITION_DESCRIPTION_LENGTH,
  MAX_EXHIBITION_TITLE_LENGTH,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  createExhibitionAction,
  updateExhibitionAction,
} from "@/modules/exhibitions/actions";

export interface ExhibitionUniversityOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface ExhibitionFormValues {
  id: string;
  title: string;
  description: string;
  curatorNote: string | null;
  universityId: string | null;
  startsAtLocal: string | null;
  endsAtLocal: string | null;
}

export function ExhibitionForm({
  locale,
  dict,
  universities,
  mode,
  exhibition,
}: {
  locale: Locale;
  dict: Dictionary;
  universities: ExhibitionUniversityOption[];
  mode: "create" | "edit";
  exhibition?: ExhibitionFormValues;
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createExhibitionAction : updateExhibitionAction,
    initialFormState,
  );
  const t = dict.exhibitions.form;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {exhibition ? (
        <input type="hidden" name="exhibitionId" value={exhibition.id} />
      ) : null}

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "create" ? t.createTitle : t.editTitle}
          </CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {mode === "create" ? t.createSubtitle : t.editSubtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <Field label={t.title} htmlFor="exhibition-title">
            <Input
              id="exhibition-title"
              name="title"
              defaultValue={exhibition?.title ?? ""}
              placeholder={t.titlePlaceholder}
              maxLength={MAX_EXHIBITION_TITLE_LENGTH}
              required
            />
          </Field>

          <Field label={t.description} htmlFor="exhibition-description">
            <Textarea
              id="exhibition-description"
              name="description"
              defaultValue={exhibition?.description ?? ""}
              placeholder={t.descriptionPlaceholder}
              maxLength={MAX_EXHIBITION_DESCRIPTION_LENGTH}
              rows={6}
              required
            />
          </Field>

          <Field
            label={t.curatorNote}
            htmlFor="exhibition-curator-note"
            hint={t.curatorNoteHint}
          >
            <Textarea
              id="exhibition-curator-note"
              name="curatorNote"
              defaultValue={exhibition?.curatorNote ?? ""}
              placeholder={t.curatorNotePlaceholder}
              maxLength={MAX_EXHIBITION_CURATOR_NOTE_LENGTH}
              rows={4}
            />
          </Field>

          <Field
            label={t.university}
            htmlFor="exhibition-university"
            hint={t.universityHint}
          >
            <Select
              id="exhibition-university"
              name="universityId"
              defaultValue={exhibition?.universityId ?? ""}
            >
              <option value="">{t.universityNone}</option>
              {universities.map((university) => (
                <option key={university.id} value={university.id}>
                  {locale === "ar" ? university.nameAr : university.nameEn}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={t.startsAt}
              htmlFor="exhibition-starts-at"
              hint={t.startsAtHint}
            >
              <Input
                id="exhibition-starts-at"
                name="startsAt"
                type="datetime-local"
                defaultValue={exhibition?.startsAtLocal ?? ""}
              />
            </Field>
            <Field
              label={t.endsAt}
              htmlFor="exhibition-ends-at"
              hint={t.endsAtHint}
            >
              <Input
                id="exhibition-ends-at"
                name="endsAt"
                type="datetime-local"
                defaultValue={exhibition?.endsAtLocal ?? ""}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending
            ? t.submitting
            : mode === "create"
              ? t.submitCreate
              : t.submitEdit}
        </Button>
      </div>
    </form>
  );
}
