"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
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
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { AcademicTree } from "@/lib/academic-types";
import { initialFormState } from "@/lib/validation";
import { AcademicFields } from "@/components/forms/academic-fields";
import { submitVerificationAction } from "@/modules/settings/actions";

export function VerificationForm({
  locale,
  dict,
  tree,
  initialProfile,
}: {
  locale: Locale;
  dict: Dictionary;
  tree: AcademicTree;
  initialProfile: {
    university_id: string | null;
    faculty_id: string | null;
    department_id: string | null;
    academic_year: string | null;
  };
}) {
  const [state, formAction, pending] = useActionState(
    submitVerificationAction,
    initialFormState,
  );
  const t = dict.settings.memberships;

  if (state.status === "success") {
    return <Alert variant="success">{state.message}</Alert>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.verificationTitle}</CardTitle>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.verificationHint}
        </p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="locale" value={locale} />
          {state.status === "error" && state.message ? (
            <Alert variant="destructive">{state.message}</Alert>
          ) : null}

          <AcademicFields
            locale={locale}
            tree={tree}
            required
            labels={{
              university: t.university,
              selectUniversity: dict.onboarding.selectUniversity,
              faculty: t.faculty,
              selectFaculty: dict.onboarding.selectFaculty,
              department: t.department,
              selectDepartment: dict.onboarding.selectDepartment,
            }}
            initialUniversityId={initialProfile.university_id}
            initialFacultyId={initialProfile.faculty_id}
            initialDepartmentId={initialProfile.department_id}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t.academicYear} htmlFor="verification-academic-year">
              <Input
                id="verification-academic-year"
                name="academicYear"
                defaultValue={initialProfile.academic_year ?? ""}
                placeholder={dict.onboarding.academicYearPlaceholder}
                maxLength={40}
                required
              />
            </Field>

            <Field label={t.method} htmlFor="verification-method">
              <Select id="verification-method" name="method" defaultValue="manual">
                <option value="manual">{t.methodManual}</option>
                <option value="student_card">{t.methodStudentCard}</option>
                <option value="university_email" disabled>
                  {t.methodUniversityEmail}
                </option>
              </Select>
            </Field>
          </div>

          <Field label={t.note} htmlFor="verification-note">
            <Textarea
              id="verification-note"
              name="note"
              placeholder={t.notePlaceholder}
              maxLength={500}
              rows={3}
            />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
              {pending ? dict.common.sending : t.submitRequest}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
