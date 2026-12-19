"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Save } from "lucide-react";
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
  cn,
} from "@midad/ui";
import { MEMBERSHIP_TYPES, type MembershipType } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { AcademicTree } from "@/lib/academic-types";
import { initialFormState } from "@/lib/validation";
import { AcademicFields } from "@/components/forms/academic-fields";
import { saveOnboardingAction } from "@/modules/onboarding/actions";

export function OnboardingForm({
  locale,
  dict,
  tree,
  initialMemberships,
  initialProfile,
}: {
  locale: Locale;
  dict: Dictionary;
  tree: AcademicTree;
  initialMemberships: MembershipType[];
  initialProfile: {
    university_id: string | null;
    faculty_id: string | null;
    department_id: string | null;
    academic_year: string | null;
  };
}) {
  const [state, formAction, pending] = useActionState(
    saveOnboardingAction,
    initialFormState,
  );
  const [selected, setSelected] = useState<MembershipType[]>(
    initialMemberships.length > 0 ? initialMemberships : ["student"],
  );
  const t = dict.onboarding;
  const ForwardIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  function toggle(type: MembershipType, checked: boolean) {
    setSelected((current) =>
      checked
        ? Array.from(new Set([...current, type]))
        : current.filter((item) => item !== type),
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="locale" value={locale} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t.membershipTitle}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.membershipHint}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {MEMBERSHIP_TYPES.map((type) => {
              const info = dict.memberships[type];
              const checked = selected.includes(type);
              return (
                <label
                  key={type}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                    checked
                      ? "border-[var(--primary)] bg-[var(--accent-soft)]/50"
                      : "border-[var(--border)] hover:bg-[var(--muted)]/50",
                  )}
                >
                  <Checkbox
                    name="membershipTypes"
                    value={type}
                    checked={checked}
                    onChange={(event) => toggle(type, event.target.checked)}
                    className="mt-1"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-semibold">
                      {info.label}
                    </span>
                    <span className="block text-xs leading-relaxed text-[var(--muted-foreground)]">
                      {info.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {selected.includes("student") ? (
            <Alert variant="info">{t.studentVerificationNote}</Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.academicTitle}</CardTitle>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.academicHint}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <AcademicFields
            locale={locale}
            tree={tree}
            labels={{
              university: t.university,
              selectUniversity: t.selectUniversity,
              faculty: t.faculty,
              selectFaculty: t.selectFaculty,
              department: t.department,
              selectDepartment: t.selectDepartment,
            }}
            initialUniversityId={initialProfile.university_id}
            initialFacultyId={initialProfile.faculty_id}
            initialDepartmentId={initialProfile.department_id}
          />
          <Field label={t.academicYear} htmlFor="onboarding-academic-year">
            <Input
              id="onboarding-academic-year"
              name="academicYear"
              defaultValue={initialProfile.academic_year ?? ""}
              placeholder={t.academicYearPlaceholder}
              maxLength={40}
            />
          </Field>
          <Alert variant="info">{t.privacyNote}</Alert>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={`/${locale}/settings/profile`}
          className="text-sm font-medium text-[var(--muted-foreground)] underline-offset-4 hover:underline"
        >
          {t.skip}
        </Link>
        <Button type="submit" size="lg" disabled={pending}>
          <Save className="size-4" aria-hidden="true" />
          {pending ? dict.common.saving : t.submit}
          <ForwardIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
