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
  MAX_CHALLENGE_DESCRIPTION_LENGTH,
  MAX_CHALLENGE_RULES_LENGTH,
  MAX_CHALLENGE_TITLE_LENGTH,
  MAX_CHALLENGE_VOTES_PER_USER,
} from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { ArtworkCategoryInfo } from "@/lib/artworks";
import { initialFormState } from "@/lib/validation";
import {
  createChallengeAction,
  updateChallengeAction,
} from "@/modules/challenges/actions";

export interface UniversityOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface ChallengeFormValues {
  id: string;
  title: string;
  description: string;
  rules: string | null;
  categoryId: string | null;
  universityId: string | null;
  startsAtLocal: string;
  submissionsDeadlineLocal: string;
  votingDeadlineLocal: string | null;
  maxVotesPerUser: number;
}

export function ChallengeForm({
  locale,
  dict,
  categories,
  universities,
  mode,
  challenge,
}: {
  locale: Locale;
  dict: Dictionary;
  categories: ArtworkCategoryInfo[];
  universities: UniversityOption[];
  mode: "create" | "edit";
  challenge?: ChallengeFormValues;
}) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createChallengeAction : updateChallengeAction,
    initialFormState,
  );
  const t = dict.challenges.form;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {challenge ? (
        <input type="hidden" name="challengeId" value={challenge.id} />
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
          <Field label={t.title} htmlFor="challenge-title">
            <Input
              id="challenge-title"
              name="title"
              defaultValue={challenge?.title ?? ""}
              placeholder={t.titlePlaceholder}
              maxLength={MAX_CHALLENGE_TITLE_LENGTH}
              required
            />
          </Field>

          <Field label={t.description} htmlFor="challenge-description">
            <Textarea
              id="challenge-description"
              name="description"
              defaultValue={challenge?.description ?? ""}
              placeholder={t.descriptionPlaceholder}
              maxLength={MAX_CHALLENGE_DESCRIPTION_LENGTH}
              rows={6}
              required
            />
          </Field>

          <Field label={t.rules} htmlFor="challenge-rules" hint={t.rulesHint}>
            <Textarea
              id="challenge-rules"
              name="rules"
              defaultValue={challenge?.rules ?? ""}
              placeholder={t.rulesPlaceholder}
              maxLength={MAX_CHALLENGE_RULES_LENGTH}
              rows={4}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={t.category}
              htmlFor="challenge-category"
              hint={t.categoryHint}
            >
              <Select
                id="challenge-category"
                name="categoryId"
                defaultValue={challenge?.categoryId ?? ""}
              >
                <option value="">{t.categoryNone}</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {locale === "ar" ? category.name_ar : category.name_en}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={t.university}
              htmlFor="challenge-university"
              hint={t.universityHint}
            >
              <Select
                id="challenge-university"
                name="universityId"
                defaultValue={challenge?.universityId ?? ""}
              >
                <option value="">{t.universityNone}</option>
                {universities.map((university) => (
                  <option key={university.id} value={university.id}>
                    {locale === "ar" ? university.nameAr : university.nameEn}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label={t.startsAt} htmlFor="challenge-starts-at">
              <Input
                id="challenge-starts-at"
                name="startsAt"
                type="datetime-local"
                defaultValue={challenge?.startsAtLocal ?? ""}
                required
              />
            </Field>
            <Field
              label={t.submissionsDeadline}
              htmlFor="challenge-submissions-deadline"
              hint={t.datesHint}
            >
              <Input
                id="challenge-submissions-deadline"
                name="submissionsDeadlineAt"
                type="datetime-local"
                defaultValue={challenge?.submissionsDeadlineLocal ?? ""}
                required
              />
            </Field>
            <Field
              label={t.votingDeadline}
              htmlFor="challenge-voting-deadline"
              hint={t.votingHint}
            >
              <Input
                id="challenge-voting-deadline"
                name="votingDeadlineAt"
                type="datetime-local"
                defaultValue={challenge?.votingDeadlineLocal ?? ""}
              />
            </Field>
          </div>

          <Field label={t.maxVotes} htmlFor="challenge-max-votes" hint={t.maxVotesHint}>
            <Input
              id="challenge-max-votes"
              name="maxVotesPerUser"
              type="number"
              min={1}
              max={MAX_CHALLENGE_VOTES_PER_USER}
              defaultValue={challenge?.maxVotesPerUser ?? 3}
              required
            />
          </Field>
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
