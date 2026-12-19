"use client";

import { useActionState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@midad/ui";
import { locales } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import { localeLabels } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { AcademicTree } from "@/lib/academic-types";
import type { ProfileRow } from "@/lib/types";
import { initialFormState } from "@/lib/validation";
import { AcademicFields } from "@/components/forms/academic-fields";
import { updateProfileAction } from "@/modules/settings/actions";

export function ProfileSettingsForm({
  locale,
  dict,
  tree,
  profile,
}: {
  locale: Locale;
  dict: Dictionary;
  tree: AcademicTree;
  profile: ProfileRow;
}) {
  const [state, formAction, pending] = useActionState(
    updateProfileAction,
    initialFormState,
  );
  const t = dict.settings.profile;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.subtitle}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.displayName} htmlFor="profile-display-name">
              <Input
                id="profile-display-name"
                name="displayName"
                defaultValue={profile.display_name}
                maxLength={80}
                required
              />
            </Field>
            <Field
              label={t.username}
              htmlFor="profile-username"
              hint={dict.auth.register.usernameHint}
            >
              <Input
                id="profile-username"
                name="username"
                dir="ltr"
                className="text-start"
                defaultValue={profile.username}
                maxLength={30}
                required
              />
            </Field>
          </div>

          <Field label={t.bio} htmlFor="profile-bio">
            <Textarea
              id="profile-bio"
              name="bio"
              defaultValue={profile.bio ?? ""}
              placeholder={t.bioPlaceholder}
              maxLength={600}
              rows={4}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={t.language}
              htmlFor="profile-locale"
              hint={t.languageHint}
            >
              <Select
                id="profile-locale"
                name="preferredLocale"
                defaultValue={profile.locale}
              >
                {locales.map((item) => (
                  <option key={item} value={item}>
                    {localeLabels[item]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t.academicYear}
              htmlFor="profile-academic-year"
            >
              <Input
                id="profile-academic-year"
                name="academicYear"
                defaultValue={profile.academic_year ?? ""}
                maxLength={40}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.academicTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <AcademicFields
            locale={locale}
            tree={tree}
            labels={{
              university: dict.onboarding.university,
              selectUniversity: dict.onboarding.selectUniversity,
              faculty: t.faculty,
              selectFaculty: dict.onboarding.selectFaculty,
              department: t.department,
              selectDepartment: dict.onboarding.selectDepartment,
            }}
            initialUniversityId={profile.university_id}
            initialFacultyId={profile.faculty_id}
            initialDepartmentId={profile.department_id}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.privacyTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-4">
            <Checkbox
              name="isPublic"
              defaultChecked={profile.is_public}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-semibold">{t.isPublic}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted-foreground)]">
                {t.isPublicHint}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-4">
            <Checkbox
              name="showUniversity"
              defaultChecked={profile.show_university}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-semibold">
                {t.showUniversity}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted-foreground)]">
                {t.showUniversityHint}
              </span>
            </span>
          </label>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? dict.common.saving : t.submit}
        </Button>
      </div>
    </form>
  );
}
