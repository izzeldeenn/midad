"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { UserMinus, UserPlus } from "lucide-react";
import {
  Alert,
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from "@midad/ui";
import { MAX_AMBASSADOR_BIO_LENGTH } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { initialFormState } from "@/lib/validation";
import {
  appointAmbassadorAction,
  removeAmbassadorAction,
} from "@/modules/ambassadors/actions";

export interface DepartmentOption {
  id: string;
  label: string;
}

export function AmbassadorAppointForm({
  locale,
  dict,
  departments,
}: {
  locale: Locale;
  dict: Dictionary;
  departments: DepartmentOption[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    appointAmbassadorAction,
    initialFormState,
  );
  const t = dict.ambassadors;

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state, router]);

  if (departments.length === 0) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">
        {t.noDepartments}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">{state.message}</Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.usernameLabel} htmlFor="ambassador-username">
          <Input
            id="ambassador-username"
            name="username"
            placeholder={t.usernamePlaceholder}
            dir="ltr"
            autoComplete="off"
            required
          />
        </Field>
        <Field label={t.departmentLabel} htmlFor="ambassador-department">
          <Select
            id="ambassador-department"
            name="departmentId"
            defaultValue=""
            required
          >
            <option value="" disabled>
              {t.departmentPlaceholder}
            </option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label={t.bioLabel} htmlFor="ambassador-bio">
        <Textarea
          id="ambassador-bio"
          name="bio"
          placeholder={t.bioPlaceholder}
          maxLength={MAX_AMBASSADOR_BIO_LENGTH}
          rows={3}
        />
      </Field>

      <Field
        label={t.termEndLabel}
        htmlFor="ambassador-term-end"
        hint={t.termEndHint}
      >
        <Input id="ambassador-term-end" name="termEnd" type="date" />
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          <UserPlus aria-hidden="true" />
          {pending ? t.appointing : t.appointButton}
        </Button>
      </div>
    </form>
  );
}

export function AmbassadorRemoveButton({
  locale,
  dict,
  ambassadorId,
}: {
  locale: Locale;
  dict: Dictionary;
  ambassadorId: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    removeAmbassadorAction,
    initialFormState,
  );
  const t = dict.ambassadors;

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state, router]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(t.removeConfirm)) event.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="ambassadorId" value={ambassadorId} />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        <UserMinus aria-hidden="true" />
        {t.removeButton}
      </Button>
      {state.status === "error" && state.message ? (
        <Alert variant="destructive">{state.message}</Alert>
      ) : null}
    </form>
  );
}
