"use client";

import { useActionState, useState } from "react";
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
import {
  locales,
  MAX_EXTERNAL_LINKS,
  MAX_LINK_LABEL_LENGTH,
  MAX_LINK_URL_LENGTH,
  MAX_SKILLS,
  type ExternalLink,
} from "@midad/shared";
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
  const [links, setLinks] = useState<ExternalLink[]>(() =>
    profile.external_links && profile.external_links.length > 0
      ? profile.external_links
      : [{ label: "", url: "" }],
  );

  function updateLink(index: number, field: keyof ExternalLink, value: string) {
    setLinks((current) =>
      current.map((link, i) => (i === index ? { ...link, [field]: value } : link)),
    );
  }

  function addLink() {
    setLinks((current) =>
      current.length >= MAX_EXTERNAL_LINKS
        ? current
        : [...current, { label: "", url: "" }],
    );
  }

  function removeLink(index: number) {
    setLinks((current) => {
      const next = current.filter((_, i) => i !== index);
      return next.length > 0 ? next : [{ label: "", url: "" }];
    });
  }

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

          <Field
            label={t.skillsLabel}
            htmlFor="profile-skills"
            hint={t.skillsHint}
          >
            <Input
              id="profile-skills"
              name="skills"
              defaultValue={(profile.skills ?? []).slice(0, MAX_SKILLS).join(", ")}
              placeholder={t.skillsPlaceholder}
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
          <CardTitle>{t.linksTitle}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.linksHint}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {links.map((link, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
            >
              <Field label={t.linkLabel} htmlFor={`link-label-${index}`}>
                <Input
                  id={`link-label-${index}`}
                  name="linkLabel"
                  value={link.label}
                  onChange={(event) =>
                    updateLink(index, "label", event.target.value)
                  }
                  placeholder={t.linkLabelPlaceholder}
                  maxLength={MAX_LINK_LABEL_LENGTH}
                />
              </Field>
              <Field label={t.linkUrl} htmlFor={`link-url-${index}`}>
                <Input
                  id={`link-url-${index}`}
                  name="linkUrl"
                  dir="ltr"
                  className="text-start"
                  value={link.url}
                  onChange={(event) =>
                    updateLink(index, "url", event.target.value)
                  }
                  placeholder={t.linkUrlPlaceholder}
                  maxLength={MAX_LINK_URL_LENGTH}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeLink(index)}
                className="mb-0.5"
              >
                {t.removeLink}
              </Button>
            </div>
          ))}
          {links.length < MAX_EXTERNAL_LINKS ? (
            <Button type="button" variant="outline" size="sm" onClick={addLink}>
              {t.addLink}
            </Button>
          ) : null}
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
